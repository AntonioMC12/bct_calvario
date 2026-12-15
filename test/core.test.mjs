import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { testStore } from '../scripts/test-store.mjs';
import { hashPassword } from '../server/security.mjs';
import { createAppServer } from '../scripts/serve.mjs';
import { samplePdf } from '../scripts/sample-pdf.mjs';
import { canRespondToEvent, localMinute, madridInstant } from '../src/time.js';
import { sendDueReminders } from '../server/events.mjs';
import { unzipSync } from 'fflate';
import { partMatch, samePart } from '../src/parts.js';
import { offlineWorks } from '../src/storage.js';

const { db,close } = await testStore();
const mailbox = [];
let offset = 0;
const server = createAppServer(db, {
  sendMail: async message => { mailbox.push(message); },
  accountClock: () => Date.now() + offset,
});
const secret = 'Prueba-efimera-a0';
let base, admin, director, musician, newcomer;
let event, future, previous, work;
const ids = {};

function client() {
  let cookie;
  return async (path, method = 'GET', body, headers = {}) => {
    const response = await fetch(base + '/api' + path, {
      method,
      headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    const type = response.headers.get('content-type') || '';
    const data = type.startsWith('application/json') ? await response.json() :
      type === 'application/zip' || type.startsWith('audio/') ? new Uint8Array(await response.arrayBuffer()) : await response.text();
    return { status: response.status, type, data };
  };
}

function takeToken(address, route) {
  const mail = mailbox.findLast(item => item.to === address && item.text.includes('#/' + route + '/'));
  assert.ok(mail, 'Falta el correo para ' + address);
  return mail.text.match(/#\/(?:verificar|restablecer)\/([a-zA-Z0-9_-]{43})/)[1];
}

before(async () => {
  const hash = await hashPassword(secret);
  const insert = db.prepare(`
    INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at)
    VALUES (?, ?, ?, ?, 'Corneta','Primera', ?, 'active', ?)
  `);
  for (const role of ['admin','director','musician']) {
    ids[role] = randomUUID();
    await insert.run(ids[role],role + '@test.invalid',hash,'Cuenta ' + role,role === 'admin' ? 'director' : role,new Date().toISOString());
  }
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  base = 'http://127.0.0.1:' + server.address().port;
  [admin,director,musician,newcomer] = Array.from({ length:4 }, client);
  for (const [role,send] of Object.entries({ admin,director,musician })) {
    assert.equal((await send('/login','POST',{ email:role + '@test.invalid', password:secret })).status,200);
  }
  const time = offset => localMinute(Date.now() + offset * 86400000);
  future = { title:'Ensayo de prueba', type:'Ensayo', starts:time(1), ends:localMinute(Date.parse(madridInstant(time(1))) + 3600000),
    location:'Local, sala 1',town:'Doña Mencía',description:'Línea 1\nLínea 2' };
  previous = { ...future, title:'Ensayo pasado', starts:time(-1), ends:localMinute(Date.parse(madridInstant(time(-1))) + 3600000) };
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await close();
});

test('cada miembro edita solo su perfil y puede conservar o quitar su foto', async () => {
  const anonymous = client();
  assert.equal((await anonymous('/profile')).status,401);
  const original = (await musician('/profile')).data;
  assert.deepEqual(original,{ given_name:'Cuenta musician',family_name:'',address:'',phone:'',nickname:'',photo:'' });
  const photo = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/' +
    '2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/' +
    'wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/' +
    '8QAFQEBAQAAAAAAAAAAAAAAAAAABQb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCUACrZ/9k=';
  const input = {
    given_name:'María del Mar',family_name:'García Ruiz',address:'Calle de prueba, 1\nCórdoba',phone:'+34 600 000 000',nickname:'Mari',photo,
  };
  try {
    assert.equal((await anonymous('/profile','PUT',input)).status,401);
    assert.equal((await musician('/profile','PUT',input,{ 'X-Calvario-Account':ids.admin })).status,409);
    assert.equal((await musician('/profile','PUT',{ ...input,photo:'PHN2Zy8+' })).status,422);
    assert.equal((await musician('/profile','PUT',{ ...input,given_name:'' })).status,422);
    const saved = await musician('/profile','PUT',{ ...input,id:ids.admin,role:'director' });
    assert.deepEqual(saved,{ status:200,type:'application/json; charset=utf-8',
      data:{ name:'María del Mar García Ruiz',profile_nickname:'Mari',profile_photo:photo } });
    assert.deepEqual((await musician('/profile')).data,input);
    const dashboard = (await musician('/dashboard')).data.member;
    assert.equal(dashboard.role,'musician');
    assert.equal(dashboard.profile_photo,photo);
    assert.equal(dashboard.profile_address,undefined);
    assert.equal(dashboard.profile_phone,undefined);
    assert.equal((await admin('/profile')).data.given_name,'Cuenta admin');
    const details = { ...input };
    delete details.photo;
    assert.equal((await musician('/profile','PUT',{ ...details,nickname:'Mar' })).data.profile_photo,photo);
    assert.equal((await musician('/profile','PUT',{ ...details,photo:'' })).data.profile_photo,'');
    assert.equal((await musician('/profile')).data.photo,'');
  } finally {
    await musician('/profile','PUT',original);
  }
});

test('dos cuentas de Dirección consultan el mismo informe agregado sin motivos privados', async () => {
  const saved = await director('/events','POST',{ ...previous,title:'Ensayo para informe' });
  assert.equal(saved.status,201);
  const target = '/events/' + saved.data.id;
  assert.equal((await director(target+'/intention/'+ids.musician,'PUT',{ value:'no',version:0 })).status,200);
  await db.prepare('UPDATE intentions SET reason = ? WHERE event_id = ? AND member_id = ?')
    .run('Motivo ficticio reservado',saved.data.id,ids.musician);
  assert.equal((await director(target+'/presence','PUT',{ rows:[
    { id:ids.musician,value:'present' }, { id:ids.admin,value:'absent' },
  ] })).status,200);
  const day = previous.starts.slice(0,10);
  const filters = { from:day,to:day,type:'Ensayo' };
  const report = '/reports/attendance';
  assert.equal((await client()(report,'POST',filters)).status,401);
  assert.equal((await musician(report,'POST',filters)).status,403);
  assert.equal((await director(report,'POST',{ ...filters,from:'2026-02-30' })).status,422);
  const result = await director(report,'POST',filters);
  assert.equal(result.status,200);
  const adminResult = await admin(report,'POST',filters);
  assert.equal(adminResult.status,200);
  assert.deepEqual(adminResult.data,result.data);
  const rows = result.data.rows.filter(row => row.id === saved.data.id);
  assert.equal(rows.length,1);
  assert.deepEqual(Object.fromEntries(['recorded','yes','no','present','absent'].map(key => [key,rows[0][key]])),
    { recorded:2,yes:0,no:1,present:1,absent:1 });
  assert.doesNotMatch(JSON.stringify(rows),/Motivo ficticio reservado|@test\.invalid|member_id/);
  assert.ok(!(await director(report,'POST',{ ...filters,type:'Concierto' })).data.rows.some(row => row.id === saved.data.id));
});

test('dos cuentas de Dirección gestionan comunicados y consultan acuses agregados', async () => {
  const event = await director('/events','POST',{ ...previous,title:'Convocatoria del comunicado' });
  assert.equal(event.status,201);
  const content = { title:'Comunicado de prueba',message:'Recordatorio de ensayo.',eventId:event.data.id };
  assert.equal((await musician('/notices','POST',content)).status,403);
  assert.equal((await director('/notices','POST',{ ...content,eventId:'inexistente' })).status,404);
  assert.equal((await musician('/notices/audience')).status,403);
  const audience = await director('/notices/audience');
  assert.equal(audience.status,200);
  assert.deepEqual((await admin('/notices/audience')).data,audience.data);
  const sent = await admin('/notices','POST',content);
  assert.equal(sent.status,201);
  const link = '/notices/' + sent.data.id;
  const own = (await musician('/dashboard')).data.notices.find(item => item.id === sent.data.id);
  assert.equal(own.event_id,event.data.id);
  assert.equal(own.read_at,null);
  assert.equal((await musician(link+'/receipts')).status,403);
  assert.deepEqual((await admin(link+'/receipts')).data,{ total:audience.data.total, confirmed:0 });
  for (let i = 0; i < 2; i++) assert.equal((await musician(link+'/read','PUT',{})).status,200);
  assert.deepEqual((await director(link+'/receipts')).data,{ total:audience.data.total, confirmed:1 });
});

test('un miembro sin cuenta cuenta en la presencia y conserva su historial al causar baja', async () => {
  const profile = { name:'Componente sin cuenta', instrument:'Tuba', voice:'Segunda' };
  const members = '/management/members';
  const audience = (await director('/notices/audience')).data.total;
  assert.equal((await client()(members,'POST',profile)).status,401);
  assert.equal((await musician(members,'POST',profile)).status,403);
  assert.equal((await admin(members,'POST',{ ...profile,name:' ' })).status,422);
  const created = await admin(members,'POST',{ name:profile.name,email:'correo@test.invalid',role:'director' });
  assert.equal(created.status,201);
  const id = created.data.id;
  const endpoint = members + '/' + id;
  const directory = await director('/management');
  const member = directory.data.members.find(item => item.id === id);
  assert.equal(member.email,null);
  assert.equal(member.role,'musician');
  assert.equal(member.status,'active');
  assert.equal(member.instrument,'');
  assert.equal((await musician(endpoint,'PUT',profile)).status,403);
  assert.equal((await director(endpoint,'PUT',{ ...profile,voice:'Primera' })).status,200);
  assert.equal((await director('/notices/audience')).data.total,audience);

  const event = await director('/events','POST',{ ...previous,title:'Ensayo con ficha sin cuenta' });
  assert.equal(event.status,201);
  const path = '/events/' + event.data.id;
  const roster = (await director(path)).data.roster.find(item => item.id === id);
  assert.deepEqual([roster.voice,roster.intention,roster.presence],['Primera','unset','unset']);
  const rows = [{ id,value:'present' }];
  assert.equal((await director(path + '/presence','PUT',{ rows })).status,200);
  const day = previous.starts.slice(0,10);
  const report = () => admin('/reports/attendance','POST',{ from:day,to:day });
  const check = async () => {
    const totals = (await report()).data.rows.find(row => row.id === event.data.id && row.instrument === 'Tuba');
    assert.deepEqual([totals.recorded,totals.present],[1,1]);
  };
  await check();
  assert.equal(await db.prepare('SELECT 1 FROM inbox WHERE member_id = ?').get(id),undefined);
  assert.equal((await musician(endpoint + '/deactivate','POST',{})).status,403);
  assert.equal((await director(members + '/' + ids.admin + '/deactivate','POST',{})).status,404);
  assert.equal((await director(endpoint + '/deactivate','POST',{})).status,200);
  assert.equal((await director(endpoint,'PUT',profile)).status,404);
  assert.equal((await director(path + '/presence','PUT',{ rows })).status,404);
  assert.equal(Boolean((await admin(path)).data.roster.find(item => item.id === id).active),false);
  await check();
});

test('alta pendiente, aprobación y bloqueo de contactos', async () => {
  const input = { email:'alta@test.invalid', password:secret, name:'Componente nuevo', instrument:'Corneta', voice:'Segunda' };
  assert.equal((await newcomer('/request-access','POST',input)).status,201);
  const { data: { member } } = await newcomer('/session');
  assert.equal(member.status,'pending');
  assert.equal(member.needsEmailVerification,true);
  assert.equal((await newcomer('/dashboard')).status,403);
  assert.equal((await musician('/management')).status,403);
  assert.equal((await musician('/requests/' + member.id,'PUT',{ status:'active' })).status,403);
  assert.equal((await admin('/requests/' + member.id,'PUT',{ status:'active' })).status,409);
  const token = takeToken(input.email,'verificar');
  assert.equal((await newcomer('/account/reset','POST',{ token, password:'No-es-recuperacion' })).status,422);
  assert.equal((await newcomer('/account/verify','POST',{ token })).status,200);
  assert.equal((await newcomer('/account/verify','POST',{ token })).status,422);
  assert.equal((await newcomer('/session')).data.member.needsEmailVerification,false);
  assert.equal((await admin('/requests/' + member.id,'PUT',{ status:'active' })).status,200);
  assert.equal((await newcomer('/dashboard')).data.member.role,'musician');
});

test('recuperación neutral, caducidad, concurrencia y revocación de sesiones', async () => {
  const address = 'alta@test.invalid';
  const anonymous = client();
  assert.equal((await anonymous('/account/forgot','POST',{ email:'desconocido@test.invalid' })).status,202);
  assert.ok(!mailbox.some(item => item.to === 'desconocido@test.invalid'));
  assert.equal((await anonymous('/account/forgot','POST',{ email:address })).status,202);
  const oldToken = takeToken(address,'restablecer');
  assert.equal(await db.prepare('SELECT digest FROM account_tokens WHERE digest = ?').get(oldToken),undefined);
  offset += 31 * 60000;
  const replacement = 'Nuevo-acceso-prueba-01';
  assert.equal((await anonymous('/account/reset','POST',{ token:oldToken, password:replacement })).status,422);
  assert.equal((await anonymous('/account/forgot','POST',{ email:address })).status,202);
  const token = takeToken(address,'restablecer');
  assert.notEqual(token,oldToken);
  const results = await Promise.all([
    anonymous('/account/reset','POST',{ token, password:replacement }),
    anonymous('/account/reset','POST',{ token, password:replacement }),
  ]);
  assert.deepEqual(results.map(result => result.status).sort(),[200,422]);
  assert.equal((await newcomer('/dashboard')).status,401);
  assert.equal((await newcomer('/login','POST',{ email:address, password:secret })).status,401);
  assert.equal((await newcomer('/login','POST',{ email:address, password:replacement })).status,200);
  assert.equal((await newcomer('/dashboard')).data.member.role,'musician');
  offset = 0;
});

test('gestión de eventos con validación, zona Madrid y avisos transaccionales', async () => {
  assert.equal(madridInstant('2026-03-29T02:30'),null);
  assert.equal(madridInstant('2026-10-25T02:30'),null);
  assert.equal((await musician('/events','POST',future)).status,403);
  assert.equal((await admin('/events','POST',future,{ origin:'https://otra.invalid' })).status,403);
  assert.equal((await admin('/events','POST',{ ...future, ends:future.starts })).status,422);
  const created = await admin('/events','POST',future);
  assert.equal(created.status,201);
  event = created.data;
  assert.equal(event.starts,madridInstant(future.starts));
  const notices = (await musician('/dashboard')).data.notices;
  assert.ok(notices.some(notice => notice.event_id === event.id && notice.title === 'Nueva convocatoria'));
  const ics = await musician('/events/' + event.id + '/calendar');
  assert.equal(ics.status,200);
  assert.match(ics.data,/DTSTART:\d{8}T\d{6}Z\r\n/);
  assert.ok(ics.data.includes('Local\\, sala 1'));
});

test('el itinerario de una procesión es editable y respeta los destinatarios del evento', async () => {
  const procession = { ...future,title:'Procesión de prueba',type:'Procesión' };
  const itinerary = {
    name:'recorrido.geojson',
    trazado:{ type:'LineString',coordinates:[[-4.36,37.55],[-4.359,37.551]] },
    etapas:[{ nombre:'Salida',vertice:0 },{ nombre:'Llegada',fraccion:1 }],
  };
  assert.equal((await admin('/events','POST',{ ...future,itinerary })).status,422);
  assert.equal((await musician('/events','POST',{ ...procession,itinerary })).status,403);
  const invalid = { ...itinerary,trazado:{ ...itinerary.trazado,coordinates:[[0,0],[0,0]] } };
  assert.equal((await admin('/events','POST',{ ...procession,itinerary:invalid })).status,422);
  assert.equal(await db.prepare('SELECT id FROM events WHERE title = ?').get(procession.title),undefined);

  const saved = await admin('/events','POST',{
    ...procession,itinerary,audience:{ members:[ids.musician],instruments:[] },
  });
  assert.equal(saved.status,201);
  const path = '/events/' + saved.data.id;
  assert.equal((await client()(path)).status,401);
  assert.equal((await newcomer(path)).status,404);
  assert.deepEqual((await musician(path)).data.itinerary,itinerary);
  const update = (version,values) => admin(path,'PUT',{ ...procession,version,...values });
  assert.equal((await musician(path,'PUT',{ ...procession,version:saved.data.version,itinerary:null })).status,403);
  const typeChange = await update(saved.data.version,{ type:'Actuación' });
  assert.equal(typeChange.status,200);
  assert.equal((await musician(path)).data.itinerary,null);
  const restored = await update(typeChange.data.version,{});
  assert.deepEqual((await musician(path)).data.itinerary,itinerary);

  const replacement = { ...itinerary,name:'recorrido-revisado.geojson',etapas:[] };
  const changed = await update(restored.data.version,{ itinerary:replacement });
  assert.equal(changed.status,200);
  assert.equal((await update(restored.data.version,{ itinerary:null })).status,409);
  assert.deepEqual((await musician(path)).data.itinerary,replacement);
  assert.equal((await update(changed.data.version,{ itinerary:null })).status,200);
  assert.equal((await musician(path)).data.itinerary,null);
});

test('intención, reintento idempotente, corrección y privacidad', async () => {
  const path = '/events/' + event.id;
  const update = { value:'no', reason:'Prueba privada', version:0, key:randomUUID() };
  assert.equal((await musician(path + '/intention','PUT',update,{ 'x-calvario-account':ids.director })).status,409);
  const receipt = await musician(path + '/intention','PUT',update);
  assert.equal(receipt.status,200);
  assert.deepEqual((await musician(path + '/intention','PUT',update)).data,receipt.data);
  const notice = (await musician('/dashboard')).data.notices.find(item => item.event_id === event.id);
  assert.ok(notice.read_at);
  assert.equal((await admin('/dashboard')).data.notices.find(item => item.id === notice.id).read_at,null);
  const roster = async send => (await send(path)).data.roster.find(row => row.id === ids.musician);
  const managed = await roster(admin);
  assert.deepEqual(await roster(director),managed);
  assert.equal(managed.reason,update.reason);
  assert.equal(managed.intention_version,1);
  assert.equal('email' in managed,false);
  const publicRow = await roster(newcomer);
  assert.equal(publicRow.reason,null);
  assert.equal(publicRow.presence,null);
  assert.equal(publicRow.presence_version,null);
  assert.equal(publicRow.intention_version,null);
  assert.equal((await musician(path)).data.event.reason,update.reason);
  const correction = path + '/intention/' + ids.musician;
  assert.equal((await newcomer(correction,'PUT',{ value:'yes', version:1 })).status,403);
  assert.equal((await admin(correction,'PUT',{ value:'yes', version:1 })).status,200);
  assert.equal((await musician(path + '/intention','PUT',update)).data.code,'conflict');
  assert.equal((await roster(director)).intention,'yes');
});

test('la lista se puede habilitar por evento y conserva las presencias registradas', async () => {
  const disabled = await director('/events','POST',{ ...previous, title:'Convocatoria sin lista', roll_call:false });
  assert.equal(disabled.status,201);
  assert.equal(disabled.data.roll_call,0);
  const path = '/events/' + disabled.data.id;
  const marks = { rows:[{ id:ids.musician, value:'present' }] };
  assert.equal((await director(path + '/presence','PUT',marks)).status,409);
  const date = previous.starts.slice(0,10);
  let report = await director('/reports/attendance','POST',{ from:date,to:date });
  assert.ok(report.data.rows.every(row => row.id !== disabled.data.id));
  const enabled = await director(path,'PUT',{ ...previous, version:disabled.data.version, roll_call:true });
  assert.equal(enabled.status,200);
  assert.equal(enabled.data.roll_call,1);
  assert.equal((await musician(path + '/presence','PUT',marks)).status,403);
  assert.equal((await director(path + '/presence','PUT',marks)).status,200);
  assert.equal((await director(path,'PUT',{ ...previous,version:enabled.data.version,roll_call:false })).status,409);
  report = await director('/reports/attendance','POST',{ from:date,to:date });
  assert.ok(report.data.rows.some(row => row.id === disabled.data.id && row.present === 1));
  const futureRoll = await director('/events','POST',{ ...future,roll_call:true });
  assert.equal((await director('/events/' + futureRoll.data.id + '/presence','PUT',marks)).status,409);
});

test('presencia detecta versiones antiguas por componente y revierte el lote en conflicto',async () => {
  const path = '/events/' + (await director('/events','POST',previous)).data.id;
  const mark = (id,value,version = null) => ({ id,value,version });
  const read = async () => (await admin(path)).data.roster.find(row => row.id === ids.musician);
  const save = (user,...rows) => user(path + '/presence','PUT',{ rows });
  assert.equal((await read()).presence_version,null);
  assert.equal((await save(director,mark(ids.musician,'present'))).status,200);
  const first = await read();
  assert.ok(first.presence_version);
  const conflict = await save(admin,mark(ids.admin,'absent'),mark(ids.musician,'absent'));
  assert.equal(conflict.status,409);
  assert.equal(conflict.data.code,'presence_conflict');
  assert.equal((await read()).presence,'present');
  assert.equal((await save(admin,mark(ids.admin,'present'))).status,200);
  assert.equal((await save(admin,mark(ids.musician,'absent',first.presence_version))).status,200);
  assert.notEqual((await read()).presence_version,first.presence_version);
  assert.equal((await save(director,mark(ids.musician,'unset',first.presence_version))).status,409);
  assert.equal((await read()).presence,'absent');
});

test('la intención cierra al terminar el día en Madrid y la presencia es independiente', async () => {
  const past = (await admin('/events','POST',previous)).data;
  const path = '/events/' + past.id;
  assert.equal((await musician(path + '/intention','PUT',{ value:'yes', version:0 })).data.code,'closed');
  const member = ids.musician;
  assert.equal((await director(path + '/intention/' + member,'PUT',{ value:'yes', version:0 })).status,200);
  const updates = { rows:[{ id:member, value:'absent' }] };
  assert.equal((await musician(path + '/presence','PUT',updates)).status,403);
  assert.equal((await director(path + '/presence','PUT',{ rows:[...updates.rows,{ id:ids.admin,value:'invalid' }] })).status,422);
  const history = async () => (await musician('/dashboard')).data.events.find(row => row.id === past.id);
  assert.equal((await history()).presence,'unset');
  assert.equal((await admin(path + '/presence','PUT',updates)).status,200);
  assert.equal((await history()).intention,'yes');
  assert.equal((await history()).presence,'absent');

  const start = localMinute(Date.now()).slice(0,10) + 'T00:00';
  const today = await admin('/events','POST',{
    ...previous, title:'Convocatoria de hoy', starts:start, ends:start.replace('T00:00','T01:00'), roll_call:false,
  });
  assert.equal(today.status,201);
  const intention = '/events/' + today.data.id + '/intention';
  assert.equal((await musician(intention,'PUT',{ value:'yes', version:0 })).status,200);
  assert.equal((await musician(intention,'PUT',{ value:'no', version:1 })).status,200);
  const summer = { starts:'2026-07-07T17:00:00.000Z', cancelled:0 };
  assert.equal(canRespondToEvent(summer,'2026-07-07T21:59:59.999Z'),true);
  assert.equal(canRespondToEvent(summer,'2026-07-07T22:00:00.000Z'),false);
});

test('cambio de horario, cancelación, recordatorio y confirmación individual de lectura', async () => {
  const path = '/events/' + event.id;
  const edited = await admin(path,'PUT',{ ...future, ends:localMinute(Date.parse(event.ends) + 60000),
    version:event.version, reminder_minutes:120 });
  assert.equal(edited.status,200);
  const cancelled = await director(path + '/cancel','POST',{ version:edited.data.version });
  assert.equal(cancelled.status,200);
  assert.equal(cancelled.data.cancelled,1);
  await sendDueReminders(db,new Date(Date.parse(event.starts) - 60000).toISOString());
  assert.equal((await musician(path + '/intention','PUT',{ value:'no',version:2 })).data.code,'closed');
  const notices = async send => (await send('/dashboard')).data.notices.filter(notice => notice.event_id === event.id);
  const inbox = await notices(musician);
  assert.ok(inbox.some(notice => notice.title === 'Cambio de horario'));
  assert.ok(!inbox.some(notice => notice.title === 'Recordatorio de evento'));
  const got = inbox.find(notice => notice.title === 'Evento cancelado');
  assert.equal(got.read_at,null);
  assert.equal((await musician('/notices/' + got.id + '/read','PUT',{})).status,200);
  assert.ok((await notices(musician)).find(notice => notice.id === got.id).read_at);
  assert.equal((await notices(admin)).find(notice => notice.id === got.id).read_at,null);
  const opened = await admin(path + '/read','PUT',{});
  assert.ok(opened.data.confirmed.some(notice => notice.id === got.id && notice.read_at));
  assert.deepEqual((await admin(path + '/read','PUT',{})).data,{ confirmed:[] });
  assert.ok((await notices(admin)).find(notice => notice.id === got.id).read_at);
  assert.equal((await director('/notices','POST',{ title:'Información',message:'Mensaje' })).status,201);
});

test('el recordatorio se recalcula y se emite una sola vez', async () => {
  const { data: created } = await admin('/events','POST',{ ...future, reminder_minutes:90 });
  const path = '/events/' + created.id;
  const originalTime = Date.parse(created.starts);
  const shifted = await director(path,'PUT',{
    ...future, starts:localMinute(originalTime + 7200000), ends:localMinute(originalTime + 10800000),
    version:created.version, reminder_minutes:90,
  });
  assert.equal(shifted.status,200);
  const reminders = async () => (await musician('/dashboard')).data.notices.filter(
    notice => notice.event_id === created.id && notice.title === 'Recordatorio de evento');
  await sendDueReminders(db,new Date(originalTime - 1800000).toISOString());
  assert.equal((await reminders()).length,0);
  const eligible = new Date(Date.parse(shifted.data.starts) - 3600000).toISOString();
  await sendDueReminders(db,eligible);
  await sendDueReminders(db,eligible);
  assert.equal((await reminders()).length,1);
});

test('formación manual con versiones y retiro explícito', async () => {
  const path = '/events/' + event.id + '/formation';
  assert.equal((await director(path)).status,200);
  assert.equal((await musician(path)).status,403);
  const member = ids.musician;
  const formation = { columns:2, positions:[null,member], version:0 };
  assert.equal((await musician(path,'PUT',formation)).status,403);
  assert.equal((await admin(path,'PUT',{ ...formation, positions:[member,member] })).status,422);
  assert.equal((await director(path,'PUT',formation)).status,200);
  assert.equal((await admin(path,'PUT',formation)).status,409);
  assert.equal((await admin(path,'PUT',{ ...formation, positions:[null,null], version:1 })).data.code,'removal');
  assert.equal((await admin(path)).data.positions[1],member);
  const template = '/events/' + event.id + '/template';
  assert.equal((await musician(template,'POST',{ name:'Dos columnas' })).status,403);
  assert.equal((await director(template,'POST',{ name:'Dos columnas' })).status,201);
  assert.ok((await admin(path)).data.templates.some(item => item.name === 'Dos columnas'));
});

test('dirección crea obras y carga partituras que siguen privadas hasta su validación', async () => {
  const metadata = { title:'Obra de dirección',authors:'Autoría de prueba',genre:'Marcha' };
  assert.equal((await musician('/works','POST',metadata)).status,403);
  const created = await director('/works','POST',metadata);
  assert.equal(created.status,201);
  const id = created.data.id;
  const lookup = async send => (await send('/dashboard')).data.works.find(item => item.id === id);
  assert.deepEqual((await lookup(director)).scores,[]);
  assert.equal(await lookup(musician),undefined);
  const path = '/works/' + id + '/scores';
  const input = { name:'direccion.pdf',instrument:'Corneta',voice:'Primera',content:samplePdf().toString('base64') };
  assert.equal((await musician(path,'POST',input)).status,403);
  const uploaded = await director(path,'POST',input);
  assert.equal(uploaded.status,201);
  const pdf = '/files/' + uploaded.data.id;
  assert.equal((await lookup(director)).scores[0].approved,0);
  assert.equal(await lookup(musician),undefined);
  assert.equal((await musician(pdf)).status,404);
  assert.equal((await director(pdf + '/approve','PUT',{})).status,200);
  assert.equal((await lookup(musician)).scores[0].approved,1);
  assert.equal((await musician(pdf)).type,'application/pdf');
});

test('el catálogo vincula por ID las fichas y los PDF con coincidencia inequívoca', async () => {
  const instrument = await director('/catalog-values','POST',{ kind:'instrument',label:'Bombardino' });
  const voice = await director('/catalog-values','POST',{ kind:'voice',label:'1',instrument:'Bombardino' });
  const { data:work } = await director('/works','POST',{ title:'Prueba de catálogo compartido',authors:'Prueba',genre:'Marcha' });
  try {
    assert.equal(instrument.status,201);
    assert.equal(voice.status,201);
    const member = await director('/management/members','POST',{ name:'Ficha de prueba',instrument:'Bombardino',voice:'1' });
    assert.equal(member.status,201);
    const upload = label => director('/works/' + work.id + '/scores','POST',{
      name:'bombardino.pdf',instrument:'Bombardino',voice:label,content:samplePdf('Bombardino').toString('base64'),
    });
    const matching = await upload('1°');
    const unresolved = await upload('');
    assert.equal(matching.status,201);
    assert.equal(unresolved.status,201);
    for (const [table,id,expected] of [
      ['members',member.data.id,voice.data.id],
      ['files',matching.data.id,voice.data.id],
      ['files',unresolved.data.id,null],
    ]) {
      const linked = await db.prepare('SELECT catalog_instrument_id,catalog_voice_id FROM ' + table + ' WHERE id = ?').get(id);
      assert.deepEqual({ ...linked },{ catalog_instrument_id:instrument.data.id,catalog_voice_id:expected });
    }
  } finally {
    assert.equal((await director('/catalog-values/' + instrument.data.id,'DELETE',{})).status,200);
  }
});

test('catálogo, PDF, ZIP y copia local conservan las partes al vincular referencias',async () => {
  const instrument = 'Instrumento de referencia';
  const route = '/management/members/' + ids.musician;
  const profile = { name:'Cuenta musician',instrument,voice:'1',secondary_voice:'2' };
  const work = (await director('/works','POST',{ title:'Comparación por ID',authors:'Demo',genre:'Marcha' })).data;
  const create = async (kind,label) => {
    const result = await director('/catalog-values','POST',{kind,label,instrument});
    assert.equal(result.status,201);
    return result.data.id;
  };
  const key = await create('instrument',instrument);
  try {
    for (const label of ['1','2','3','Primera']) await create('voice',label);
    assert.equal((await director(route,'PUT',profile)).status,200);
    const scores = [];
    for (const voice of ['1','2','','Primera','3','1 A']) {
      const name = 'voz-' + scores.length + '.pdf';
      const result = await director('/works/' + work.id + '/scores','POST',{
        instrument,voice,name,content:samplePdf(name).toString('base64'),
      });
      assert.equal(result.status,201);
      scores.push(result.data.id);
    }
    assert.equal((await director('/scores/approve','PUT',{ ids:scores })).status,200);
    for (const linked of [true,false]) {
      if (!linked) assert.equal((await director('/catalog-values/' + key,'DELETE',{})).status,200);
      const { member,works } = (await musician('/dashboard')).data;
      assert.equal(member.catalog_instrument_id,linked ? key : null);
      const expected = new Set(scores.slice(0,4));
      const chosen = works.find(item => item.id === work.id).scores;
      assert.deepEqual(new Set(chosen.map(score => score.id)),expected);
      if (linked) assert.deepEqual(chosen.map(s => partMatch(s,member)).sort(),['alias','catalog','catalog','common']);
      const full = (await director('/dashboard')).data.works.filter(item => item.id === work.id);
      assert.deepEqual(new Set(offlineWorks(full,member)[0].scores.map(s => s.id)),expected);
      for (const id of scores) assert.equal((await musician('/files/' + id)).status,expected.has(id) ? 200 : 404);
      const zip = await musician('/scores/export','POST',{ ids:[...expected] });
      assert.equal(Object.keys(unzipSync(zip.data)).length,4);
      assert.equal((await musician('/scores/export','POST',{ ids:scores })).status,404);
    }
  } finally {
    await director(route,'PUT',{name:profile.name,instrument:'Corneta',voice:'Primera',secondary_voice:''});
  }
});

test('las variantes de las voces solo coinciden dentro del mismo instrumento y parte', () => {
  const member = (instrument,voice,secondary_voice = '') => ({ instrument,voice,secondary_voice });
  const score = (instrument,voice) => ({ instrument,voice });
  const linked = { ...member('Corneta','1'),catalog_instrument_id:'a',catalog_voice_id:'v' };
  assert.equal(partMatch({...linked,voice:'2'},linked),null);
  assert.equal(partMatch({...linked,catalog_instrument_id:'b'},linked),null);
  assert.equal(partMatch(score('Corneta','Primera'),linked),'legacy');
  assert.ok(samePart(score('Bombardino','1°'),member('Bombardino','Primera')));
  assert.ok(samePart(score('Bombardino','2.º'),member('Bombardino','Voz 1','Segunda voz')));
  assert.ok(samePart(score('Trompeta','Trompeta 1ª A'),member('Trompeta','Primera A')));
  assert.ok(samePart(score('Trompeta','1ªB'),member('Trompeta','Parte 1 - B')));
  assert.ok(samePart(score('Corneta','Corneta 2ª Acordes'),member('Corneta','Segunda acordes')));
  assert.ok(samePart(score('Trombón','Trombón de Pistones'),member('Trombon','Pistones')));
  assert.ok(!samePart(score('Trompeta','Trompeta 1ª A'),member('Trompeta','Primera B')));
  assert.ok(!samePart(score('Trompeta','Trompeta 1ª A'),member('Trompeta','Primera')));
  assert.ok(!samePart(score('Corneta','Corneta 2ª Acordes'),member('Corneta','Segunda')));
  assert.ok(!samePart(score('Corneta','Trompeta 2ª'),member('Corneta','Segunda')));
  assert.ok(!samePart(score('Tuba','Primera'),member('Bombardino','1')));
  assert.ok(samePart(score('Bombardino',''),member('Bombardino','1','2')));
  assert.ok(samePart(score('Percusión',''),member('Percusión','Tambor')));
  assert.ok(!samePart(score('Bombardino',''),member('Tuba','1')));
});

test('el ZIP y los enlaces directos aplican instrumento, voz y versión vigente', async () => {
  const book = await director('/works','POST',{ title:'Partes de ensayo',authors:'Prueba',genre:'Marcha' });
  const other = await director('/works','POST',{ title:'Otra obra',authors:'Prueba',genre:'Marcha' });
  const publish = async (workId, name, instrument, voice) => {
    const data = { name,instrument,voice,content:samplePdf(name).toString('base64') };
    const uploaded = await director('/works/' + workId + '/scores','POST',data);
    assert.equal(uploaded.status,201);
    assert.equal((await director('/files/' + uploaded.data.id + '/approve','PUT',{})).status,200);
    return uploaded.data.id;
  };
  const own = await publish(book.data.id,'mi-voz.pdf','córneta','PRIMERA');
  const extra = await publish(other.data.id,'otra-obra.pdf','Corneta','Primera');
  const otherVoice = await publish(book.data.id,'otra-voz.pdf','Corneta','Segunda');
  const otherInstrument = await publish(book.data.id,'otro-instrumento.pdf','Trompeta','Primera');
  const lookup = async () => (await musician('/dashboard')).data.works.find(item => item.id === book.data.id).scores;
  assert.deepEqual((await lookup()).map(file => file.id),[own]);
  for (const id of [otherVoice,otherInstrument]) assert.equal((await musician('/files/' + id)).status,404);
  assert.equal((await director('/files/' + otherVoice)).status,200);
  assert.equal((await musician('/scores/export','POST',{ ids:[own,otherVoice] })).status,404);
  const selected = await musician('/scores/export','POST',{ ids:[extra] });
  assert.equal(selected.type,'application/zip');
  assert.deepEqual(Object.keys(unzipSync(selected.data)),['001-otra-obra.pdf']);
  const mine = await musician('/scores/export','POST',{});
  assert.equal(mine.status,200);
  assert.deepEqual(Object.keys(unzipSync(mine.data)).filter(name => /mi-voz|otra-obra|otra-voz|otro-instrumento/.test(name)).map(name => name.slice(4)).sort(),
    ['mi-voz.pdf','otra-obra.pdf']);
  const replace = '/files/' + own + '/replace';
  assert.equal((await director(replace,'POST',{ name:'mal.pdf',content:Buffer.from('%PDF-1.4\n%%EOF').toString('base64') })).status,422);
  const content = samplePdf('Nueva versión').toString('base64');
  const discarded = await director(replace,'POST',{ name:'descartar.pdf',content });
  assert.equal(discarded.status,201);
  assert.equal((await director('/files/' + discarded.data.id,'DELETE',{})).status,200);
  const replacement = await director(replace,'POST',{ name:'nueva-version.pdf',content });
  assert.equal(replacement.status,201);
  assert.equal((await musician('/files/' + own)).status,200);
  assert.equal((await musician('/files/' + replacement.data.id)).status,404);
  const pending = await director('/works/' + other.data.id + '/scores','POST',{
    name:'pendiente.pdf',instrument:'Corneta',voice:'Primera',content:samplePdf('Pendiente').toString('base64'),
  });
  assert.equal(pending.status,201);
  const batch = '/scores/approve';
  const batchIds = [replacement.data.id,pending.data.id];
  assert.equal((await musician(batch,'PUT',{ ids:batchIds })).status,403);
  assert.equal((await director(batch,'PUT',{ ids:[] })).status,422);
  assert.equal((await director(batch,'PUT',{ ids:[...batchIds,discarded.data.id] })).status,404);
  assert.equal((await musician('/files/' + own)).status,200);
  for (const id of batchIds) assert.equal((await musician('/files/' + id)).status,404);
  const published = await admin(batch,'PUT',{ ids:batchIds });
  assert.equal(published.status,200);
  assert.equal(published.data.approved,2);
  assert.equal((await director(batch,'PUT',{ ids:batchIds })).data.approved,0);
  assert.equal((await musician('/files/' + pending.data.id)).status,200);
  assert.equal((await musician('/files/' + own)).status,404);
  assert.deepEqual((await lookup()).map(file => file.id),[replacement.data.id]);
  assert.equal((await director('/files/' + own)).status,200);
  assert.equal((await director(replace,'POST',{ name:'otra-version.pdf',content })).status,409);

  const member = '/management/members/' + ids.musician;
  const profile = { name:'Cuenta musician',instrument:'Corneta',voice:'Primera' };
  assert.equal((await musician(member,'PUT',{ ...profile,secondary_voice:'Segunda' })).status,403);
  assert.equal((await director(member,'PUT',{ ...profile,secondary_voice:'PRÍMERA' })).status,422);
  assert.equal((await director(member,'PUT',{ ...profile,secondary_voice:'Segunda' })).status,200);
  assert.equal((await musician('/dashboard')).data.member.secondary_voice,'Segunda');
  assert.deepEqual(new Set((await lookup()).map(file => file.id)),new Set([replacement.data.id,otherVoice]));
  assert.equal((await musician('/files/' + otherVoice)).status,200);
  assert.equal((await musician('/files/' + otherInstrument)).status,404);
  const both = await musician('/scores/export','POST',{ ids:[replacement.data.id,otherVoice] });
  assert.equal(both.status,200);
  assert.equal(Object.keys(unzipSync(both.data)).length,2);
  assert.equal((await director(member,'PUT',profile)).status,200);
  assert.equal((await musician('/dashboard')).data.member.secondary_voice,'Segunda');
  assert.equal((await director(member,'PUT',{ ...profile,secondary_voice:'' })).status,200);
  assert.equal((await musician('/files/' + otherVoice)).status,404);

  const first = await publish(book.data.id,'bombardino-primera.pdf','Bombardino','1°');
  const second = await publish(book.data.id,'bombardino-segunda.pdf','Bombardino','2º');
  const third = await publish(book.data.id,'bombardino-tercera.pdf','Bombardino','3.ª');
  const noVoice = await publish(book.data.id,'bombardino-sin-voz.pdf','Bombardino','');
  try {
    assert.equal((await director(member,'PUT',{ ...profile,instrument:'Bombardino',voice:'Voz 1',secondary_voice:'Segunda' })).status,200);
    assert.deepEqual(new Set((await lookup()).map(file => file.id)),new Set([first,second,noVoice]));
    for (const id of [first,second,noVoice]) assert.equal((await musician('/files/' + id)).status,200);
    assert.equal((await musician('/files/' + third)).status,404);
    const parts = await musician('/scores/export','POST',{ ids:[first,second,noVoice] });
    assert.equal(parts.status,200);
    assert.equal(Object.keys(unzipSync(parts.data)).length,3);
    assert.equal((await musician('/scores/export','POST',{ ids:[first,third] })).status,404);
  } finally {
    await director(member,'PUT',{ ...profile,secondary_voice:'' });
  }
});

test('graba audio privado y YouTube en obras y enlaza un repertorio a la convocatoria', async () => {
  const first = await director('/works','POST',{ title:'Marcha con audio',authors:'Autoría de prueba' });
  const second = await director('/works','POST',{ title:'Marcha con vídeo',authors:'Autoría de prueba' });
  assert.equal(first.status,201);
  assert.equal(second.status,201);
  const audio = Buffer.from('524946462600000057415645666d74201000000001000100401f0000803e00000200100064617461020000000000','hex');
  const recording = '/works/' + first.data.id + '/recording';
  const youtube = 'https://youtu.be/abcd1234XYZ?si=prueba';
  assert.equal((await musician(recording,'PUT',{ youtube })).status,403);
  assert.equal((await director(recording,'PUT',{ youtube:'https://youtube.com.example.invalid/watch?v=abcd1234XYZ' })).status,422);
  assert.equal((await director(recording,'PUT',{ name:'audio.wav',content:'JVBERi0xLjQ=',youtube })).status,422);
  assert.equal((await director(recording,'PUT',{ name:'marcha.wav',content:audio.toString('base64'),youtube })).status,200);
  assert.equal((await director('/works/' + second.data.id + '/recording','PUT',{ youtube })).status,200);
  assert.equal((await client()(recording)).status,401);
  const playback = await musician(recording);
  assert.equal(playback.type,'audio/wav');
  assert.deepEqual(Buffer.from(playback.data),audio);
  const catalogEntry = (await musician('/dashboard')).data.works.find(work => work.id === first.data.id);
  assert.equal(catalogEntry.youtube,'https://www.youtube.com/watch?v=abcd1234XYZ');
  assert.equal(catalogEntry.audio_name,'marcha.wav');
  assert.equal(Object.hasOwn(catalogEntry,'content'),false);

  assert.equal((await musician('/events/repertoire-options')).status,403);
  const choices = await director('/events/repertoire-options');
  assert.ok(choices.data.works.some(work => work.id === second.data.id));
  const repertoire = [second.data.id,first.data.id];
  const created = await director('/events','POST',{ ...future,title:'Ensayo con repertorio',repertoire,
    audience:{ members:[ids.musician],instruments:[] },roll_call:false });
  assert.equal(created.status,201);
  const path = '/events/' + created.data.id;
  const saved = await musician(path);
  assert.deepEqual(saved.data.repertoire.map(work => work.id),repertoire);
  assert.equal(saved.data.repertoire[1].audio_name,'marcha.wav');
  assert.equal((await musician(path,'PUT',{ ...future,repertoire:[],version:created.data.version })).status,403);
  assert.equal((await director(path,'PUT',{ ...future,repertoire:[first.data.id,'no-existe'],version:created.data.version })).status,422);
  assert.equal((await musician(path)).data.event.title,'Ensayo con repertorio');
  assert.deepEqual((await musician(path)).data.repertoire.map(work => work.id),repertoire);
  assert.equal((await director(path,'PUT',{ ...future,repertoire:[first.data.id],version:created.data.version })).status,200);
  assert.deepEqual((await musician(path)).data.repertoire.map(work => work.id),[first.data.id]);
  assert.equal((await director(recording,'PUT',{ removeAudio:true,youtube })).status,200);
  assert.equal((await musician(recording)).status,404);
  assert.equal((await musician(path)).data.repertoire[0].youtube,catalogEntry.youtube);
});

test('Dirección presta material a un miembro sin cuenta y conserva las devoluciones', async () => {
  const endpoint = '/material';
  const asset = { name:'Tuba de pruebas',code:'t-01',category:'Instrumentos',condition:'usable' };
  const created = await director(endpoint,'POST',asset);
  assert.equal(created.status,201);
  const path = endpoint + '/' + created.data.id;
  assert.equal((await musician(endpoint)).status,403);
  assert.equal((await musician(path + '/loan','POST',{ version:1,memberId:ids.musician })).status,403);
  assert.equal((await director(endpoint,'POST',{ ...asset,code:'T-01' })).status,409);
  const roster = await director('/management/members','POST',{ name:'Miembro del inventario' });
  assert.equal(roster.status,201);
  const input = { version:1,memberId:roster.data.id };
  const attempts = await Promise.all([director(path + '/loan','POST',input),admin(path + '/loan','POST',input)]);
  assert.deepEqual(attempts.map(result => result.status).sort(),[200,409]);
  assert.equal((await director(path + '/archive','POST',{ version:2 })).status,409);
  assert.equal((await director(path + '/return','POST',{ version:2 })).status,200);
  assert.equal((await director(path + '/archive','POST',{ version:3 })).status,200);
  assert.equal((await director(path + '/loan','POST',{ ...input,version:4 })).status,409);
  const data = (await director(endpoint)).data;
  assert.equal(data.items.find(item => item.id === created.data.id).archived,1);
  const loan = data.loans.find(item => item.item_id === created.data.id);
  assert.equal(loan.member_id,roster.data.id);
  assert.ok(loan.returned_at);
  assert.equal((await director(path + '/restore','POST',{ version:4 })).status,200);
});

test('vincular una solicitud verificada conserva la presencia y evita duplicar la ficha', async () => {
  const created = await director('/management/members','POST',{ name:'Ficha previa',instrument:'Tuba' });
  const id = created.data.id;
  const event = await director('/events','POST',{ ...previous,title:'Ensayo de la ficha previa' });
  assert.equal((await director('/events/' + event.data.id + '/presence','PUT',{ rows:[{ id,value:'present' }] })).status,200);
  const user = client();
  const email = 'vinculada@test.invalid';
  const access = { email,password:secret,name:'Perfil desde solicitud',instrument:'Corneta' };
  assert.equal((await user('/request-access','POST',access)).status,201);
  const pending = (await user('/session')).data.member.id;
  const route = '/requests/' + pending;
  const link = { status:'active',memberId:id };
  assert.equal((await director(route,'PUT',link)).status,409);
  assert.equal((await user('/account/verify','POST',{ token:takeToken(email,'verificar') })).status,200);
  assert.equal((await director(route,'PUT',{ ...link,memberId:ids.admin })).status,409);
  assert.equal((await director(route,'PUT',link)).status,200);
  const dashboard = (await user('/dashboard')).data;
  assert.equal(dashboard.member.id,id);
  assert.equal(dashboard.member.instrument,'Tuba');
  assert.equal(dashboard.events.find(item => item.id === event.data.id).presence,'present');
  const directory = (await director('/management')).data.members;
  assert.equal(directory.some(member => member.id === pending),false);
  assert.equal(directory.find(member => member.id === id).email,email);
  assert.equal((await client()('/login','POST',{ email,password:secret })).status,200);
});

test('Dirección configura las sugerencias del catálogo sin alterar las fichas existentes', async () => {
  const path = '/catalog-values';
  const input = { kind:'instrument',label:'Flauta travesera' };
  assert.equal((await musician(path,'POST',input)).status,403);
  const added = await director(path,'POST',input);
  assert.equal(added.status,201);
  assert.equal((await director(path,'POST',{ ...input,label:'FLÁUTA TRAVESERA' })).status,409);
  assert.ok((await client()('/session')).data.catalogValues.some(value => value.id === added.data.id));
  assert.equal((await director(path + '/' + added.data.id,'DELETE',{})).status,200);
  assert.ok(!(await musician('/dashboard')).data.catalogValues.some(value => value.id === added.data.id));
  assert.equal((await musician('/session')).data.member.instrument,'Corneta');
});

test('las solicitudes eligen instrumento y su voz del catálogo de la banda', async () => {
  const path = '/catalog-values';
  const add = async input => { const result = await director(path,'POST',input); assert.equal(result.status,201); return result.data.id; };
  const a = await add({ kind:'instrument',label:'Bombardino de prueba' });
  const b = await add({ kind:'instrument',label:'Tuba de prueba' });
  try {
    assert.equal((await director(path,'POST',{ kind:'voice',label:'Voz 1' })).status,422);
    assert.equal((await musician(path,'POST',{ kind:'voice',label:'Voz 1',instrument:'Bombardino de prueba' })).status,403);
    await add({ kind:'voice',label:'Voz 1',instrument:'Bombardino de prueba' });
    await add({ kind:'voice',label:'Voz 1',instrument:'Tuba de prueba' });
    assert.equal((await director(path,'POST',{ kind:'voice',label:'VÓZ 1',instrument:'Tuba de prueba' })).status,409);
    const roster = await director('/management/members','POST',{ name:'Músico de prueba',instrument:'Bombardino de prueba',voice:'Voz 1' });
    assert.equal(roster.status,201);
    const endpoint = '/management/members/' + roster.data.id;
    const profile = { name:'Músico de prueba',instrument:'Tuba de prueba',voice:'Voz 1' };
    assert.equal((await musician('/management')).status,403);
    assert.equal((await musician(endpoint,'PUT',profile)).status,403);
    assert.equal((await admin(endpoint,'PUT',profile)).status,200);
    assert.equal((await director(endpoint,'PUT',{ ...profile,voice:'Ajena' })).status,422);
    const saved = (await director('/management')).data.members.find(member => member.id === roster.data.id);
    assert.equal(saved.instrument,'Tuba de prueba');
    assert.equal(saved.voice,'Voz 1');
    await director(endpoint + '/deactivate','POST',{});
    const signup = (instrument,voice,email = randomUUID() + '@test.invalid') => client()('/request-access','POST',{
      name:'Solicitud ficticia',email,password:secret,instrument,voice,
    });
    assert.equal((await signup('Ajeno','')).status,422);
    assert.equal((await signup('Bombardino de prueba','')).status,422);
    assert.equal((await signup('Bombardino de prueba','Voz ajena')).status,422);
    const user = client();
    assert.equal((await user('/request-access','POST',{
      name:'Solicitud ficticia',email:randomUUID() + '@test.invalid',password:secret,instrument:'Bombardino de prueba',voice:'Voz 1',
    })).status,201);
    const pendingId = (await user('/session')).data.member.id;
    assert.equal((await db.prepare('SELECT voice FROM members WHERE id = ?').get(pendingId)).voice,'Voz 1');
    await director(path + '/' + b,'DELETE',{});
    const c = await add({ kind:'instrument',label:'Percusión de prueba' });
    try {
      assert.equal((await signup('Percusión de prueba','Voz 1')).status,422);
      assert.equal((await signup('Percusión de prueba','')).status,201);
    } finally { await director(path + '/' + c,'DELETE',{}); }
    assert.ok(!(await client()('/session')).data.catalogValues.some(value => value.instrument === 'Tuba de prueba'));
  } finally {
    await director(path + '/' + a,'DELETE',{});
    await director(path + '/' + b,'DELETE',{});
  }
});

test('los músicos solicitan material disponible y gestión aprueba préstamos sin duplicarlos', async () => {
  const inventory = '/material';
  const count = inventory + '/request-count';
  const input = { name:'Bombardino ficticio',code:'SOL-01',category:'Instrumentos',condition:'usable',notes:'Nota interna ficticia' };
  assert.equal((await musician(inventory,'POST',input)).status,403);
  const created = await admin(inventory,'POST',input);
  assert.equal(created.status,201);
  const itemId = created.data.id;
  const requests = '/material-requests';
  const personal = '/my-material';
  assert.equal((await client()(personal)).status,401);
  assert.equal((await musician(inventory)).status,403);
  assert.equal((await client()(count)).status,401);
  assert.equal((await musician(count)).status,403);
  const baseline = (await director(count)).data.pending;
  assert.equal(typeof baseline,'number');
  let view = (await musician(personal)).data;
  assert.ok(view.items.some(item => item.id === itemId));
  assert.ok(view.items.every(item => !('notes' in item)));
  const first = await musician(requests,'POST',{ itemId,memberId:ids.admin });
  assert.equal(first.status,201);
  assert.deepEqual((await admin(count)).data,{ pending:baseline + 1 });
  assert.equal((await musician(requests,'POST',{ itemId })).status,409);
  assert.equal((await admin(requests + '/' + first.data.id + '/cancel','POST',{})).status,404);
  assert.equal((await musician(requests + '/' + first.data.id + '/approve','POST',{})).status,403);
  assert.ok(!(await admin(personal)).data.requests.some(request => request.id === first.data.id));
  assert.ok((await director(inventory)).data.requests.some(request => request.id === first.data.id && request.member_id === ids.musician));
  assert.equal((await musician(requests + '/' + first.data.id + '/cancel','POST',{})).status,200);
  assert.deepEqual((await director(count)).data,{ pending:baseline });
  assert.equal((await director(requests + '/' + first.data.id + '/approve','POST',{})).status,409);
  const own = await musician(requests,'POST',{ itemId });
  const competitor = await admin(requests,'POST',{ itemId });
  assert.equal(own.status,201);
  assert.equal(competitor.status,201);
  const approval = requests + '/' + own.data.id + '/approve';
  const results = await Promise.all([director(approval,'POST',{}),admin(approval,'POST',{})]);
  assert.deepEqual(results.map(result => result.status).sort(),[200,409]);
  assert.equal((await musician(requests + '/' + own.data.id + '/cancel','POST',{})).status,409);
  view = (await musician(personal)).data;
  assert.equal(view.requests.find(request => request.id === own.data.id).status,'approved');
  assert.ok(!view.items.some(item => item.id === itemId));
  assert.equal(view.loans.filter(loan => loan.item_id === itemId && !loan.returned_at).length,1);
  assert.ok(!view.loans.some(loan => 'member_id' in loan || 'member_name' in loan));
  assert.equal((await admin(personal)).data.requests.find(request => request.id === competitor.data.id).status,'rejected');
  assert.equal((await musician(requests,'POST',{ itemId })).status,409);
  const item = (await director(inventory)).data.items.find(item => item.id === itemId);
  assert.equal((await admin(inventory + '/' + itemId + '/return','POST',{ version:item.version })).status,200);
  assert.ok((await musician(personal)).data.items.some(item => item.id === itemId));
  assert.ok((await musician(personal)).data.loans.find(loan => loan.item_id === itemId).returned_at);
  const pending = await musician(requests,'POST',{ itemId });
  assert.equal((await director(requests + '/' + pending.data.id + '/reject','POST',{})).status,200);
  const additional = await admin(inventory,'POST',{ ...input,code:'SOL-03' });
  const groupedFirst = await musician(requests,'POST',{ itemId });
  const groupedSecond = await admin(requests,'POST',{ itemId });
  const groupedThird = await admin(requests,'POST',{ itemId:additional.data.id });
  assert.equal(groupedThird.status,201);
  assert.equal((await director(requests + '/' + groupedFirst.data.id + '/approve','POST',{})).status,200);
  assert.equal((await director(requests + '/' + groupedSecond.data.id + '/approve','POST',{})).status,200);
  assert.equal((await admin(personal)).data.loans.find(loan => !loan.returned_at).item_id,additional.data.id);
  const secondItem = { ...input,name:'Tuba ficticia',code:'SOL-02',condition:'repair' };
  const repair = (await director(inventory,'POST',secondItem)).data.id;
  assert.equal((await musician(requests,'POST',{ itemId:repair })).status,409);
  assert.ok(!(await musician(personal)).data.items.some(item => item.id === repair));
  assert.equal((await director(inventory + '/' + repair,'PUT',{ ...secondItem,condition:'usable',version:1 })).status,200);
  const stale = await musician(requests,'POST',{ itemId:repair });
  assert.equal(stale.status,201);
  assert.equal((await director(inventory + '/' + repair + '/archive','POST',{ version:2 })).status,200);
  assert.equal((await admin(requests + '/' + stale.data.id + '/approve','POST',{})).status,409);
  assert.equal((await admin(requests + '/' + stale.data.id + '/reject','POST',{})).status,200);
  assert.equal((await musician(requests,'POST',{ itemId:repair })).status,409);
  assert.equal((await musician(requests,'POST',{ itemId:'inexistente' })).status,409);
});

test('las existencias descuentan cada préstamo y no permiten superar la cantidad disponible', async () => {
  const input = { name:'Bombardino por cantidad',code:'Q-01',category:'Viento',condition:'usable',quantity:2 };
  for (const quantity of [0,-1,1.5,10001,'2']) assert.equal((await director('/material','POST',{ ...input,quantity })).status,422);
  const created = await admin('/material','POST',input);
  assert.equal(created.status,201);
  const id = created.data.id;
  const path = '/material/' + id;
  const available = async () => (await musician('/my-material')).data.items.find(item => item.id === id)?.available ?? 0;
  assert.equal(await available(),2);
  assert.equal((await director(path + '/loan','POST',{ version:1,memberId:ids.musician })).status,200);
  assert.equal(await available(),1);
  const a = await musician('/material-requests','POST',{ itemId:id });
  const b = await admin('/material-requests','POST',{ itemId:id });
  assert.equal(a.status,201);
  assert.equal(b.status,201);
  const attempts = await Promise.all([
    director('/material-requests/' + a.data.id + '/approve','POST',{}),
    admin('/material-requests/' + b.data.id + '/approve','POST',{}),
  ]);
  assert.deepEqual(attempts.map(result => result.status).sort(),[200,409]);
  assert.equal(await available(),0);
  let data = (await director('/material')).data;
  let item = data.items.find(item => item.id === id);
  const open = data.loans.filter(loan => loan.item_id === id && !loan.returned_at);
  assert.equal(open.length,2);
  assert.equal((await director(path,'PUT',{ ...input,quantity:1,version:item.version })).status,409);
  assert.equal((await director(path + '/loan','POST',{ version:item.version,memberId:ids.admin })).status,409);
  assert.equal((await director(path + '/return','POST',{ version:item.version })).status,422);
  assert.equal((await director(path + '/return','POST',{ version:item.version,loanId:'otra-ficha' })).status,409);
  assert.equal((await admin(path + '/return','POST',{ version:item.version,loanId:open[0].id })).status,200);
  assert.equal(await available(),1);
  data = (await director('/material')).data;
  item = data.items.find(item => item.id === id);
  assert.equal(data.loans.filter(loan => loan.item_id === id && !loan.returned_at).length,1);
  assert.equal((await director(path,'PUT',{ ...input,quantity:3,version:item.version })).status,200);
  assert.equal(await available(),2);
  assert.equal((await director(path,'PUT',{ name:input.name,code:input.code,category:input.category,condition:'usable',version:item.version + 1 })).status,200);
  assert.equal((await director('/material')).data.items.find(item => item.id === id).quantity,3);
});

test('edición de obras, PDF privado, duplicados, validación por Dirección y baja', async () => {
  work = (await admin('/works','POST',{ title:'Obra',authors:'Autor; Otra autora',genre:'Marcha' })).data;
  const update = { title:'Obra revisada',authors:'Autor; Otra autora',genre:'Marcha' };
  assert.equal((await musician('/works/' + work.id,'PUT',update)).status,403);
  assert.equal((await admin('/works/inexistente','PUT',update)).status,404);
  assert.equal((await director('/works/' + work.id,'PUT',update)).status,200);
  assert.equal((await admin('/dashboard')).data.works.find(item => item.id === work.id).title,update.title);
  const path = '/works/' + work.id + '/scores';
  const input = { name:'partitura.pdf',instrument:'Corneta',voice:'Primera',content:samplePdf().toString('base64') };
  assert.equal((await musician(path,'POST',input)).status,403);
  assert.equal((await admin(path,'POST',{ ...input,content:'AAAA' })).status,422);
  const uploaded = await admin(path,'POST',input);
  assert.equal(uploaded.status,201);
  assert.equal((await admin(path,'POST',input)).status,409);
  const file = '/files/' + uploaded.data.id;
  assert.equal((await client()(file)).status,401);
  assert.equal((await musician(file)).status,404);
  assert.equal((await admin(file)).type,'application/pdf');
  assert.equal((await director(file)).type,'application/pdf');
  assert.equal((await musician(file + '/approve','PUT',{})).status,403);
  assert.equal((await admin(file + '/approve','PUT',{})).status,200);
  assert.equal((await musician(file)).type,'application/pdf');
  assert.equal((await director('/management/members/' + ids.musician + '/deactivate','POST',{})).status,200);
  assert.equal((await musician(file)).status,401);
  assert.equal((await musician('/login','POST',{ email:'musician@test.invalid',password:secret })).status,200);
  assert.equal((await musician(file)).status,403);
  assert.equal((await musician('/dashboard')).status,403);
});

test('Dirección concede su rol a músicos con cuenta y bloquea escaladas no autorizadas', async () => {
  const target = randomUUID();
  await db.prepare(`INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at)
    VALUES (?, ?, ?, 'Nuevo responsable', '', '', 'musician', 'active', ?)`)
    .run(target,'responsable@test.invalid',await hashPassword(secret),new Date().toISOString());
  const promoted = client();
  assert.equal((await promoted('/login','POST',{ email:'responsable@test.invalid',password:secret })).status,200);
  const route = '/management/members/' + target + '/grant-director';
  assert.equal((await client()(route,'POST',{})).status,401);
  assert.equal((await musician(route,'POST',{})).status,403);
  assert.equal((await promoted(route,'POST',{})).status,403);
  assert.equal((await director('/management/members/' + ids.director + '/grant-director','POST',{})).status,409);
  const roster = await director('/management/members','POST',{ name:'Sin cuenta',instrument:'',voice:'' });
  assert.equal((await director('/management/members/' + roster.data.id + '/grant-director','POST',{})).status,409);
  await db.prepare("UPDATE members SET status = 'inactive' WHERE id = ?").run(target);
  assert.equal((await director(route,'POST',{})).status,409);
  await db.prepare("UPDATE members SET status = 'active' WHERE id = ?").run(target);
  assert.equal((await director(route,'POST',{})).status,200);
  assert.equal((await db.prepare('SELECT role FROM members WHERE id = ?').get(target)).role,'director');
  assert.equal((await promoted('/management')).status,200);
  assert.equal((await promoted('/management/members/' + roster.data.id + '/grant-director','POST',{})).status,409);
  assert.equal((await admin(route,'POST',{})).status,409);
  const audit = await db.prepare("SELECT actor_id FROM audit WHERE action = 'member.grant_director' AND target = ?").get(target);
  assert.equal(audit.actor_id,ids.director);
  await db.prepare('UPDATE members SET email = ? WHERE id = ?').run('segunda-cuenta@test.invalid',roster.data.id);
  assert.equal((await promoted('/management/members/' + roster.data.id + '/grant-director','POST',{})).status,200);
});

test('Dirección elimina cuentas y credenciales; músicos y autoeliminación bloqueados', async () => {
  const id = randomUUID();
  const email = 'eliminar@test.invalid';
  await db.prepare("INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at) VALUES (?, ?, ?, 'Borrado', '', '', 'director', 'active', ?)")
    .run(id,email,await hashPassword(secret),new Date().toISOString());
  const target = client();
  assert.equal((await target('/login','POST',{ email,password:secret })).status,200);
  const path = '/management/members/' + id;
  assert.equal((await musician(path,'DELETE',{})).status,403);
  assert.equal((await target(path,'DELETE',{})).status,409);
  assert.ok(await db.prepare('SELECT id FROM members WHERE id = ?').get(id));
  await db.prepare("INSERT INTO account_tokens(digest,member_id,purpose,created,expires) VALUES (?, ?, 'reset', ?, ?)")
    .run(randomUUID(),id,Date.now(),Date.now()+60000);
  await db.prepare('INSERT INTO google_identities(google_subject,firebase_uid,member_id) VALUES (?, ?, ?)').run(randomUUID(),randomUUID(),id);
  assert.equal((await director(path,'DELETE',{})).status,200);
  assert.equal(await db.prepare('SELECT id FROM members WHERE id = ?').get(id),undefined);
  for (const table of ['sessions','account_tokens','google_identities']) {
    assert.equal((await db.prepare('SELECT count(*) AS total FROM ' + table + ' WHERE member_id = ?').get(id)).total,0);
  }
  assert.equal((await target('/dashboard')).status,401);
  assert.equal((await client()('/login','POST',{ email,password:secret })).status,401);
  assert.equal((await director(path,'DELETE',{})).status,404);
});

test('el borrado respeta préstamos pendientes y limpia historial, avisos y formaciones', async () => {
  const id = randomUUID(), item = randomUUID(), loan = randomUUID();
  await db.prepare("INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at,password_enabled) VALUES (?,NULL,'','Ficha de prueba','','','musician','inactive',?,0)").run(id,new Date().toISOString());
  await db.prepare("INSERT INTO material_items(id,code,name,category,condition,notes) VALUES (?,?,'Prueba','Prueba','usable','')").run(item,item);
  await db.prepare('INSERT INTO material_loans(id,item_id,member_id,lent_at) VALUES (?, ?, ?, ?)').run(loan,item,id,new Date().toISOString());
  const path = '/management/members/' + id;
  assert.equal((await director(path,'DELETE',{})).status,409);
  assert.ok(await db.prepare('SELECT id FROM members WHERE id = ?').get(id));
  await db.prepare('UPDATE material_loans SET returned_at = ? WHERE id = ?').run(new Date().toISOString(),loan);
  const saved = await director('/events','POST',{ ...previous,title:'Limpieza de ficha' });
  const eventId = saved.data.id;
  await db.prepare("INSERT INTO presence(event_id,member_id,value,updated_by,updated_at) VALUES (?,?,'present',?,?)").run(eventId,id,ids.director,new Date().toISOString());
  await db.prepare("INSERT INTO presence(event_id,member_id,value,updated_by,updated_at) VALUES (?,?,'present',?,?)").run(eventId,ids.musician,id,new Date().toISOString());
  await db.prepare('INSERT INTO formations(event_id,columns,positions,version) VALUES (?,1,?,1)').run(eventId,JSON.stringify([id]));
  const notice = randomUUID();
  await db.prepare("INSERT INTO notices(id,title,message,created_at,author_id) VALUES (?,'Prueba','Prueba',?,?)").run(notice,new Date().toISOString(),id);
  await db.prepare('INSERT INTO inbox(notice_id,member_id) VALUES (?,?)').run(notice,id);
  assert.equal((await director(path,'DELETE',{})).status,200);
  assert.equal((await db.prepare('SELECT count(*) AS total FROM presence WHERE member_id = ?').get(id)).total,0);
  assert.equal((await db.prepare('SELECT updated_by FROM presence WHERE event_id = ? AND member_id = ?').get(eventId,ids.musician)).updated_by,ids.director);
  assert.equal((await db.prepare('SELECT author_id FROM notices WHERE id = ?').get(notice)).author_id,null);
  assert.deepEqual(JSON.parse((await db.prepare('SELECT positions FROM formations WHERE event_id = ?').get(eventId)).positions),[null]);
  assert.equal((await db.prepare('SELECT count(*) AS total FROM material_loans WHERE member_id = ?').get(id)).total,0);
});

test('el Director General asigna cargos y sus permisos respetan los destinatarios de las convocatorias', async () => {
  const hash = await hashPassword(secret);
  const createMember = db.prepare(`
    INSERT INTO members(id,email,password,name,instrument,voice,status,created_at)
    VALUES (?, ?, ?, ?, ?, '', 'active', ?)
  `);
  const leadId = randomUUID();
  const materialId = randomUUID();
  const individualId = randomUUID();
  const groupId = randomUUID();
  for (const [id,email,instrument] of [
    [leadId,'voz','Caja'], [materialId,'material','Tuba'], [individualId,'individual','Caja'], [groupId,'grupo','Corneta'],
  ]) {
    await createMember.run(id,email+'@test.invalid',hash,email,instrument,new Date().toISOString());
  }
  const [lead,material,individual,groupMember] = Array.from({ length:4 }, client);
  for (const [email,send] of [['voz',lead],['material',material],['individual',individual],['grupo',groupMember]]) {
    assert.equal((await send('/login','POST',{ email:email+'@test.invalid',password:secret })).status,200);
  }
  const rolePath = id => '/management/members/' + id + '/role';
  assert.equal((await lead(rolePath(leadId),'PUT',{ role:'musical_director' })).status,403);
  assert.equal((await director(rolePath(leadId),'PUT',{ role:'voice_lead' })).status,422);
  assert.equal((await director(rolePath(leadId),'PUT',{ role:'musical_director' })).status,200);
  assert.equal((await director(rolePath(materialId),'PUT',{ role:'material_manager' })).status,200);
  assert.equal((await material('/management')).status,403);
  assert.equal((await material('/material')).status,200);
  assert.equal((await material('/material','POST',{ code:'ENC-01',name:'Atril',category:'Accesorios',condition:'usable' })).status,201);
  const scoreMetadata = { title:'Obra de encargado',authors:'Autoría',genre:'Marcha' };
  assert.equal((await material('/works','POST',scoreMetadata)).status,403);
  assert.equal((await material('/events','POST',future)).status,403);
  assert.equal((await lead('/material')).status,403);
  assert.equal((await lead('/management')).status,403);
  const work = await lead('/works','POST',scoreMetadata);
  assert.equal(work.status,201);
  const score = await lead('/works/' + work.data.id + '/scores','POST',{
    name:'partitura.pdf',instrument:'Caja',voice:'',content:samplePdf().toString('base64'),
  });
  assert.equal(score.status,201);
  assert.equal((await material('/files/' + score.data.id)).status,404);
  assert.equal((await material('/scores/approve','PUT',{ ids:[score.data.id] })).status,403);
  assert.equal((await lead('/scores/approve','PUT',{ ids:[score.data.id] })).status,200);
  assert.equal((await musician('/events/audience')).status,403);
  const picker = await lead('/events/audience');
  assert.equal(picker.status,200);
  assert.ok(picker.data.members.some(member => member.id === individualId && member.instrument === 'Caja'));
  assert.ok(picker.data.members.every(member => !Object.hasOwn(member,'email')));
  for (const audience of [{ members:[],instruments:[] },{ members:['inexistente'],instruments:[] }]) {
    assert.equal((await lead('/events','POST',{ ...future,audience })).status,422);
  }
  const audience = { members:[groupId,individualId],instruments:['Corneta'] };
  const saved = await lead('/events','POST',{ ...future,audience,roll_call:true,reminder_minutes:2880 });
  assert.equal(saved.status,201,JSON.stringify(saved.data));
  const id = saved.data.id;
  const path = '/events/' + id;
  assert.equal((await lead(path)).data.event.invited,0);
  assert.equal((await material(path,'PUT',{ ...future,version:saved.data.version })).status,403);
  assert.equal((await material(path+'/cancel','POST',{ version:saved.data.version })).status,403);
  assert.equal((await lead(path+'/intention/'+groupId,'PUT',{ value:'yes',version:0 })).status,403);
  assert.equal((await material(path)).status,404);
  assert.equal((await material(path+'/calendar')).status,404);
  assert.equal((await material(path+'/intention','PUT',{ value:'yes',version:0 })).status,404);
  assert.equal((await groupMember(path+'/intention','PUT',{ value:'yes',version:0 })).status,200);
  const before = await individual(path);
  assert.equal(before.status,200);
  assert.equal(before.data.roster.filter(member => member.id === groupId).length,1);
  assert.ok(!before.data.roster.some(member => member.id === materialId || member.id === leadId));
  const file = await director(path+'/attachments','POST',{ name:'convocatoria.pdf',content:samplePdf().toString('base64') });
  assert.equal(file.status,201);
  assert.equal((await material('/files/'+file.data.id)).status,404);
  assert.equal((await individual('/files/'+file.data.id)).status,200);
  const excluded = (await material('/dashboard')).data;
  assert.ok(!excluded.events.some(item => item.id === id));
  assert.ok(!excluded.notices.some(item => item.event_id === id));
  const called = (await groupMember('/dashboard')).data.notices.filter(item => item.event_id === id);
  assert.deepEqual(called.map(item => item.title).sort(),['Nueva convocatoria','Recordatorio de evento']);
  const past = await lead('/events','POST',{ ...previous,audience,roll_call:true });
  assert.equal(past.status,201);
  const presence = '/events/' + past.data.id + '/presence';
  assert.equal((await material(presence,'PUT',{ rows:[] })).status,403);
  assert.equal((await lead(presence,'PUT',{ rows:[{ id:materialId,value:'present' }] })).status,404);
  assert.equal((await lead(presence,'PUT',{ rows:[{ id:individualId,value:'present' }] })).status,200);
  const period = { from:'2026-01-01',to:'2026-12-31',type:'' };
  assert.equal((await director(rolePath(materialId),'PUT',{ role:'personnel_manager' })).status,200);
  assert.equal((await material('/material')).status,403);
  assert.equal((await material('/events','POST',future)).status,403);
  const version = (await material('/events/' + past.data.id)).data.roster.find(row => row.id === individualId).presence_version;
  assert.equal((await material(presence,'PUT',{ rows:[{ id:individualId,value:'absent',version }] })).status,200);
  assert.equal((await material('/reports/attendance','POST',period)).status,200);
  const personnel = await material('/events/' + past.data.id);
  assert.ok(personnel.data.roster.every(member => member.reason === null));
  assert.equal((await director(rolePath(materialId),'PUT',{ role:'communications' })).status,200);
  assert.equal((await material('/events/audience')).status,200);
  assert.equal((await material('/events','POST',future)).status,201);
  assert.equal((await material('/reports/attendance','POST',period)).status,403);
  assert.equal((await material(presence,'PUT',{ rows:[] })).status,403);
  const edited = await material(path,'PUT',{ ...future,version:saved.data.version });
  assert.equal(edited.status,200);
  assert.equal((await material(path+'/cancel','POST',{ version:edited.data.version })).status,200);
  assert.ok((await individual('/dashboard')).data.notices.some(item => item.event_id === id && item.title === 'Evento cancelado'));
  assert.ok(!(await material('/dashboard')).data.notices.some(item => item.event_id === id));
  for (const role of ['treasurer','other']) {
    assert.equal((await director(rolePath(materialId),'PUT',{ role })).status,200);
    assert.equal((await material('/dashboard')).data.member.role,role);
    assert.equal((await material('/events/audience')).status,403);
    assert.equal((await material('/reports/attendance','POST',period)).status,403);
    assert.equal((await material('/material')).status,403);
    assert.equal((await material('/works','POST',scoreMetadata)).status,403);
  }
  assert.equal((await director(rolePath(leadId),'PUT',{ role:'musician' })).status,200);
  assert.equal((await lead('/events','POST',future)).status,403);
  for (const memberId of [leadId,materialId,individualId,groupId]) {
    assert.equal((await director('/management/members/'+memberId,'DELETE',{})).status,200);
  }
});

test('avisos con formato y encuesta entregan a la unión de grupos y personas y solo admiten votos de destinatarios', async () => {
  const memberId = randomUUID();
  const guest = client();
  const individualId = randomUUID();
  const individual = client();
  const address = 'tuba-encuestas@test.invalid';
  const individualAddress = 'clarinete-encuestas@test.invalid';
  const hash = await hashPassword(secret);
  const insert = db.prepare("INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at) " +
    "VALUES (?, ?, ?, ?, ?, '', 'musician', 'active', ?)");
  await insert.run(memberId,address,hash,'Componente de tuba','Tuba de encuestas',new Date().toISOString());
  await insert.run(individualId,individualAddress,hash,'Componente de clarinete','Clarinete',new Date().toISOString());
  assert.equal((await guest('/login','POST',{ email:address,password:secret })).status,200);
  assert.equal((await individual('/login','POST',{ email:individualAddress,password:secret })).status,200);
  const roster = (await director('/notices/audience')).data.members;
  assert.ok(roster.some(member => member.id === memberId && member.instrument === 'Tuba de encuestas'));
  assert.ok(roster.every(member => !Object.hasOwn(member,'email')));

  const subscriptions = [memberId,individualId,ids.admin];
  for (const id of subscriptions) await db.prepare(
    "INSERT INTO push_subscriptions(id,endpoint,p256dh,auth,session_token,member_id) " +
    "SELECT ?,?,'clave-de-prueba','auth-de-prueba',token,member_id FROM sessions WHERE member_id = ? ORDER BY expires DESC LIMIT 1"
  ).run(id,'https://push.test.invalid/' + id,id);
  const audience = { members:[memberId,individualId], instruments:['Tuba de encuestas'] };
  const message = '**Ensayo** __el jueves__ ++a las nueve++ [Ver programa](https://example.org/programa)';
  const input = { title:'Horario de ensayo', message, formatted:true, audience,
    poll:{ multiple:true, question:'¿Qué días puedes asistir?', options:['Jueves','Viernes','Sábado'] } };
  assert.equal((await director('/notices','POST',{ ...input,audience:{ members:[],instruments:[] } })).status,422);
  assert.equal((await director('/notices','POST',{ ...input,poll:{ ...input.poll,options:['Jueves',' jueves '] } })).status,422);
  assert.equal((await director('/notices','POST',{ ...input,poll:{ ...input.poll,options:['Jueves'] } })).status,422);
  const created = await director('/notices','POST',input);
  assert.equal(created.status,201,JSON.stringify(created.data));
  const { id } = created.data;
  const link = '/notices/' + id;
  const notice = async send => (await send('/dashboard')).data.notices.find(item => item.id === id);
  const delivered = await notice(individual);
  assert.equal(delivered.markup,message);
  assert.equal(delivered.message,'Ensayo el jueves a las nueve Ver programa');
  assert.equal(delivered.has_poll,1);
  assert.equal((await notice(guest)).id,id);
  assert.equal((await notice(director)).sent_only,1);
  assert.equal(await notice(admin),undefined);
  const jobs = await db.prepare('SELECT subscription_id FROM push_jobs WHERE notice_id = ?').all(id);
  assert.deepEqual(jobs.map(job => job.subscription_id).sort(),[memberId,individualId].sort());
  assert.deepEqual((await director(link+'/receipts')).data,{ total:2,confirmed:0 });
  assert.equal((await admin(link+'/receipts')).status,404);
  assert.equal((await admin(link+'/read','PUT',{})).status,404);
  assert.equal((await admin(link+'/poll')).status,404);
  assert.equal((await admin(link+'/poll','PUT',{ choices:[0] })).status,404);
  assert.equal((await director(link+'/poll','PUT',{ choices:[0] })).status,403);
  assert.equal((await guest(link+'/poll')).data.results,null);
  for (const choices of [[],[1,1],[-1],[3],['1']]) assert.equal((await guest(link+'/poll','PUT',{ choices })).status,422);
  assert.deepEqual((await guest(link+'/poll','PUT',{ choices:[0,1] })).data.results,{ total:1,counts:[1,1,0] });
  assert.deepEqual((await individual(link+'/poll','PUT',{ choices:[2] })).data.results,{ total:2,counts:[1,1,1] });
  assert.deepEqual((await guest(link+'/poll','PUT',{ choices:[1] })).data.results,{ total:2,counts:[0,1,1] });
  const tally = (await director(link+'/poll')).data;
  assert.deepEqual(tally.results,{ total:2,counts:[0,1,1] });
  assert.equal(tally.canVote,false);
  assert.deepEqual(tally.choices,[]);
  assert.equal((await notice(individual)).read_at,null);
  assert.equal((await individual(link+'/read','PUT',{})).status,200);
  assert.deepEqual((await director(link+'/receipts')).data,{ total:2,confirmed:1 });

  const single = await director('/notices','POST',{ title:'Día definitivo', audience:{ members:[individualId],instruments:[] },
    poll:{ multiple:false, question:'¿Qué día prefieres?', options:['Jueves','Viernes'] } });
  assert.equal(single.status,201,JSON.stringify(single.data));
  const singlePoll = '/notices/' + single.data.id + '/poll';
  assert.equal((await individual(singlePoll,'PUT',{ choices:[0,1] })).status,422);
  assert.deepEqual((await individual(singlePoll,'PUT',{ choices:[1] })).data.choices,[1]);

  assert.equal((await director('/management/members/'+memberId,'DELETE',{})).status,200);
  assert.deepEqual((await director(link+'/poll')).data.results,{ total:1,counts:[0,0,1] });
  assert.equal((await director('/management/members/'+individualId,'DELETE',{})).status,200);
  await db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(ids.admin);
});
