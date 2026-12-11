import assert from 'node:assert/strict';
import { randomBytes, createECDH } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createAppServer } from '../scripts/serve.mjs';
import { testStore } from '../scripts/test-store.mjs';
import { hashPassword } from '../server/security.mjs';
import { notify } from '../server/events.mjs';
import { configurePush, createPushWorker } from '../server/push.mjs';
import { localMinute } from '../src/time.js';

const { db,close } = await testStore();
const password = 'Prueba-efimera-2';
const mail = [];
const claims = new Map();
const pair = createECDH('prime256v1');
pair.generateKeys();

const server = createAppServer(db,{
  google:{
    config:{ projectId:'calvario-test',authDomain:'calvario-test.firebaseapp.com',apiKey:'public-key',appId:'fixture' },
    verifyToken:async token => {
      if (!claims.has(token)) throw new Error('Firma incorrecta');
      return claims.get(token);
    },
  },
  push:{ publicKey:pair.getPublicKey().toString('base64url') },
  sendMail:async message => mail.push(message),
});
let origin;

function browser() {
  let session;
  return async (path,method = 'GET',body,headers = {}) => {
    const response = await fetch(origin + '/api' + path,{
      method, headers:{
        ...(session ? { cookie:session } : {}), ...(body ? { 'Content-Type':'application/json' } : {}), ...headers,
      }, body:body ? JSON.stringify(body) : undefined,
    });
    if (response.headers.has('set-cookie')) session = response.headers.get('set-cookie').split(';')[0];
    return { status:response.status, data:await response.json() };
  };
}

function identity(key,email,extra) {
  claims.set(key,{
    uid:'firebase:' + key, auth_time:Math.floor(Date.now() / 1000), email, email_verified:true,
    firebase:{ sign_in_provider:'google.com',identities:{ 'google.com':['provider:' + key] } }, ...extra,
  });
  return key;
}

function google(client,idToken,mode = 'login',data = {},headers) {
  return client('/auth/google','POST',{ idToken,mode,...data },headers);
}

const signIn = (client,name) => client('/login','POST',{ email:name + '@test.invalid',password });

before(async () => {
  const hash = await hashPassword(password);
  for (const [id,role] of [['admin','director'],['member','musician'],['another','musician'],['director','director']]) {
    await db.prepare(`
      INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at)
      VALUES (?, ?, ?, ?, 'Corneta', '', ?, 'active', ?)
    `).run(id,id + '@test.invalid',hash,id,role,new Date().toISOString());
  }
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await close();
});

test('Google requiere un token válido, alta completa y aprobación', async () => {
  const user = browser();
  assert.equal((await google(user,'firma-inválida')).status,401);
  const email = 'nuevo@gmail.com';
  assert.equal((await google(user,identity('unverified',email,{ email_verified:false }))).status,401);
  assert.equal((await google(user,identity('stale',email,{ auth_time:100 }))).status,401);
  const token = identity('new',email);
  assert.equal((await google(user,token)).data.code,'profile_required');
  assert.equal((await google(user,token,'register',{ name:'Nueva cuenta' })).status,422);
  assert.equal((await google(user,token,'register',{ name:'Nueva cuenta',instrument:'Corneta',role:'director' })).status,200);
  const { member } = (await user('/session')).data;
  assert.equal(member.status,'pending');
  assert.equal(member.needsEmailVerification,false);
  assert.equal((await user('/dashboard')).status,403);
  assert.equal((await user('/push')).status,403);
  const admin = browser();
  assert.equal((await signIn(admin,'admin')).status,200);
  assert.equal((await admin('/requests/' + member.id,'PUT',{ status:'active' })).status,200);
  assert.equal((await user('/dashboard')).data.member.role,'musician');
  assert.equal((await user('/account/forgot','POST',{ email })).status,202);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(mail,[]);
  assert.equal((await user('/login','POST',{ email,password })).status,401);
  assert.equal((await google(browser(),token)).status,200);
  await db.prepare("UPDATE members SET status='inactive' WHERE id = ?").run(member.id);
  assert.equal((await google(browser(),token)).status,403);
  assert.equal((await user('/dashboard')).status,403);
});

test('no fusiona por correo y la vinculación requiere contraseña, sesión y coincidencia', async () => {
  const token = identity('existing','member@test.invalid');
  const local = browser();
  assert.equal((await google(local,token)).data.code,'link_required');
  assert.equal((await signIn(local,'member')).status,200);
  const data = { password };
  assert.equal((await google(local,token,'link',data)).status,409);
  const headers = { 'x-calvario-account':'member' };
  assert.equal((await google(local,token,'link',{ password:'incorrecta' },headers)).status,401);
  assert.equal((await google(local,identity('mismatch','other@test.invalid'),'link',data,headers)).status,409);
  assert.equal((await google(local,token,'link',data,headers)).status,200);
  assert.equal((await local('/dashboard')).data.member.google_linked,1);
  const other = browser();
  assert.equal((await google(other,token)).status,200);
  assert.equal((await other('/dashboard')).data.member.id,'member');
  claims.set('damaged',{ ...claims.get(token), firebase:{ sign_in_provider:'google.com',identities:{ 'google.com':['different'] } } });
  assert.equal((await google(browser(),'damaged')).status,409);
});

test('una solicitud de Google puede vincularse a la ficha previa sin perder la identidad', async () => {
  const director = browser();
  assert.equal((await signIn(director,'director')).status,200);
  const roster = await director('/management/members','POST',{ name:'Ficha de Google',instrument:'Trompeta' });
  assert.equal(roster.status,201);
  const user = browser();
  const token = identity('roster','ficha@google.example');
  assert.equal((await google(user,token,'register',{ name:'Solicitud de Google',instrument:'Corneta' })).status,200);
  const pending = (await user('/session')).data.member;
  assert.equal((await director('/requests/' + pending.id,'PUT',{ status:'active',memberId:roster.data.id })).status,200);
  const member = (await user('/session')).data.member;
  assert.deepEqual([member.id,member.instrument,member.google_linked,member.password_enabled],[roster.data.id,'Trompeta',1,0]);
  const fresh = browser();
  assert.equal((await google(fresh,token)).status,200);
  assert.equal((await fresh('/session')).data.member.id,roster.data.id);
});

test('las claves VAPID deben corresponder al mismo par', () => {
  const scalar = pair.getPrivateKey();
  const privateKey = Buffer.concat([Buffer.alloc(32 - scalar.length),scalar]).toString('base64url');
  const env = {
    CALVARIO_PUSH_PUBLIC_KEY:pair.getPublicKey().toString('base64url'),
    CALVARIO_PUSH_PRIVATE_KEY:privateKey,
    CALVARIO_PUSH_CONTACT:'mailto:prueba@example.invalid',
  };
  assert.equal(configurePush(env).publicKey,env.CALVARIO_PUSH_PUBLIC_KEY);
  assert.throws(() => configurePush({ ...env,CALVARIO_PUSH_PRIVATE_KEY:Buffer.alloc(32).toString('base64url') }),/par válido/);
});

test('Web Push protege las suscripciones, reintenta y conserva la lectura independiente', async () => {
  const one = browser();
  const two = browser();
  assert.equal((await signIn(one,'another')).status,200);
  assert.equal((await signIn(two,'director')).status,200);
  const keys = { p256dh:pair.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url') };
  const data = { endpoint:'https://fcm.googleapis.com/fcm/send/test-unique',keys };
  assert.equal((await one('/push','POST',{ ...data,endpoint:'https://127.0.0.1/send/test' })).status,422);
  const enrolled = await one('/push','POST',data);
  assert.equal(enrolled.status,200);
  assert.equal((await one('/push','POST',data)).data.id,enrolled.data.id);
  assert.equal((await two('/push','POST',{ ...data,keys:{ ...keys,auth:randomBytes(16).toString('base64url') } })).status,409);
  await two('/push','DELETE',{ endpoint:data.endpoint });
  assert.deepEqual((await one('/push')).data.bindings,[enrolled.data.id]);
  const notice = await notify(db,'Aviso privado','Texto privado');
  const sent = [];
  let offset = 0;
  let reply = 503;
  const worker = createPushWorker(db,async (subscription,payload) => {
    sent.push({ subscription,payload });
    if (reply) throw Object.assign(new Error('Simulado'),{ statusCode:reply });
  },{ now:() => Date.now() + offset });

  await Promise.all([worker.drain(),worker.drain()]);
  assert.equal(sent.length,1);
  assert.deepEqual(sent[0].payload,{ notice,binding:enrolled.data.id });
  await worker.drain();
  assert.equal(sent.length,1);
  offset = 61000;
  reply = 0;
  await worker.drain();
  assert.equal(sent.length,2);
  const inbox = (await one('/dashboard')).data.notices.find(item => item.id === notice);
  assert.equal(inbox.message,'Texto privado');
  assert.equal(inbox.read_at,null);

  const nonInvitee = { ...data, endpoint:data.endpoint + '-other' };
  assert.equal((await two('/push','POST',nonInvitee)).status,200);
  const memberId = (await one('/dashboard')).data.member.id;
  const eventInput = {
    title:'Ensayo privado de prueba', type:'Ensayo', starts:'2027-01-10T18:00', ends:'2027-01-10T19:00',
    audience:{ members:[memberId], instruments:[] },
  };
  const created = await two('/events','POST',eventInput);
  assert.equal(created.status,201);
  const eventNotice = (await one('/dashboard')).data.notices.find(item => item.event_id === created.data.id);
  assert.equal(eventNotice.title,'Nueva convocatoria');
  await worker.drain();
  assert.equal(sent.length,3);
  assert.equal(sent[2].subscription.endpoint,data.endpoint);
  assert.deepEqual(sent[2].payload,{ notice:eventNotice.id,binding:enrolled.data.id,kind:'event_created' });

  const eventPath = '/events/' + created.data.id;
  const rescheduled = await two(eventPath,'PUT',{
    ...eventInput, version:created.data.version, starts:localMinute(Date.now() + 30 * 60000),
    ends:localMinute(Date.now() + 90 * 60000), reminder_minutes:30,
  });
  assert.equal(rescheduled.status,200);
  await worker.drain();
  assert.deepEqual(sent.slice(3).map(entry => entry.payload.kind),['event_rescheduled']);
  await one('/dashboard');
  await worker.drain();
  const reminder = sent[4].payload;
  assert.equal(reminder.kind,'event_reminder');
  assert.equal(reminder.reminder.title,eventInput.title);
  assert.equal(reminder.reminder.rehearsal,true);
  assert.ok(reminder.reminder.minutes >= 28 && reminder.reminder.minutes <= 30);

  const material = await two('/material','POST',{ name:'Atril de prueba', code:'PUSH-01', category:'Accesorios', condition:'usable' });
  assert.equal(material.status,201);
  assert.equal((await one('/material-requests','POST',{ itemId:material.data.id })).status,201);
  await worker.drain();
  assert.deepEqual(sent.slice(5).map(entry => [entry.payload.kind,entry.subscription.endpoint]),[
    ['material_request',nonInvitee.endpoint],
  ]);
  assert.ok((await two('/dashboard')).data.notices.some(item => item.id === sent[5].payload.notice));
  await two('/push','DELETE',{ endpoint:nonInvitee.endpoint });

  reply = 410;
  await notify(db,'Siguiente','Se borra la suscripción caducada.');
  await worker.drain();
  assert.deepEqual((await one('/push')).data.bindings,[]);
  assert.equal((await one('/push','POST',data)).status,200);
  await notify(db,'Otro aviso','El logout cancela este trabajo.');
  await one('/logout','POST',{});
  assert.equal((await db.prepare('SELECT count(*) AS n FROM push_jobs').get()).n,0);
  assert.equal((await one('/push')).status,401);
});

test('las nuevas solicitudes avisan solo a Dirección General y actualizan los pendientes', async () => {
  const admin = browser(), director = browser(), musician = browser(), musicalDirector = browser();
  await db.prepare("UPDATE members SET role = 'musical_director' WHERE id = 'another'").run();
  const clients = { admin,director,member:musician,another:musicalDirector };
  const bindings = {};
  const sent = [];
  const worker = createPushWorker(db,async (_subscription,payload) => sent.push(payload));
  try {
    for (const [member,client] of Object.entries(clients)) {
      assert.equal((await signIn(client,member)).status,200);
      const enrolled = await client('/push','POST',{
        endpoint:'https://fcm.googleapis.com/fcm/send/requests-' + member,
        keys:{ p256dh:pair.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url') },
      });
      assert.equal(enrolled.status,200);
      bindings[member] = enrolled.data.id;
    }
    const requestCount = '/management/request-count';
    const initial = (await admin(requestCount)).data.pending;
    const accessNotices = async client => (await client('/dashboard')).data.notices
      .filter(notice => notice.kind === 'access_request');
    const existing = new Set((await accessNotices(admin)).map(notice => notice.id));
    const applicant = browser();
    const request = { name:'Alta ficticia',email:'alta@test.invalid',password,instrument:'Corneta',voice:'' };
    assert.equal((await applicant('/request-access','POST',request)).status,201);
    const { member:pending } = (await applicant('/session')).data;
    assert.equal(pending.needsEmailVerification,true);
    assert.equal((await applicant('/request-access','POST',request)).status,409);
    const issued = (await accessNotices(admin)).filter(notice => !existing.has(notice.id));
    assert.equal(issued.length,1);
    const [notice] = issued;
    assert.equal(notice.title,'Nueva solicitud de acceso');
    assert.doesNotMatch(notice.message,/Alta ficticia|alta@test/);
    assert.ok((await accessNotices(director)).some(item => item.id === notice.id));
    assert.equal((await accessNotices(musician)).length,0);
    assert.equal((await accessNotices(musicalDirector)).length,0);
    assert.equal((await musician(requestCount)).status,403);
    assert.equal((await musicalDirector(requestCount)).status,403);
    assert.equal((await applicant(requestCount)).status,403);
    assert.equal((await director(requestCount)).data.pending,initial + 1);
    await worker.drain();
    assert.deepEqual(sent.splice(0).sort((a,b) => a.binding.localeCompare(b.binding)),
      [bindings.admin,bindings.director].sort().map(binding => ({ notice:notice.id,binding,kind:'access_request' })));
    assert.equal((await admin('/requests/' + pending.id,'PUT',{ status:'rejected' })).status,200);
    assert.equal((await director(requestCount)).data.pending,initial);

    const token = identity('access-request','alta-google@test.invalid');
    const googleApplicant = browser();
    assert.equal((await google(googleApplicant,token,'register',{ name:'Alta Google',instrument:'Corneta' })).status,200);
    const googleNotice = (await accessNotices(admin)).find(item => !existing.has(item.id) && item.id !== notice.id);
    assert.ok(googleNotice);
    await db.prepare("UPDATE members SET role = 'musical_director' WHERE id = 'director'").run();
    assert.equal((await director(requestCount)).status,403);
    assert.equal((await accessNotices(director)).length,0);
    assert.equal((await director('/notices/' + googleNotice.id + '/read','PUT',{})).status,404);
    await worker.drain();
    assert.deepEqual(sent,[{ notice:googleNotice.id,binding:bindings.admin,kind:'access_request' }]);
  } finally {
    await db.prepare("UPDATE members SET role = 'director' WHERE id = 'director'").run();
    await db.prepare("UPDATE members SET role = 'musician' WHERE id = 'another'").run();
    for (const client of Object.values(clients)) await client('/logout','POST',{});
  }
});
