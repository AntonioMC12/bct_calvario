import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { testStore } from '../scripts/test-store.mjs';
import { digest, hashPassword } from '../server/security.mjs';
import { samplePdf } from '../scripts/sample-pdf.mjs';
import { unzipSync } from 'fflate';

const site = 'https://antoniomc12.github.io/bct_calvario/';
const origin = new URL(site).origin;
const edge = 'https://vsmmpccqaywetuiyhevm.supabase.co/functions/v1/calvario-api';

test('Pages solo publica recursos estáticos y la API Edge conserva la autorización', async () => {
  const dist = resolve('dist');
  await mkdir(dist,{ recursive:true });
  const directory = await mkdtemp(join(dist,'pilot-test-'));
  const target = join(directory,'out');
  const { db,close } = await testStore('postgres',{ transactionPool:true });
  try {
    execFileSync(process.execPath,['scripts/build-pilot.mjs',target],{
      env:{ ...process.env,CALVARIO_EDGE_URL:edge,CALVARIO_SITE_URL:site },
    });
    assert.deepEqual((await readdir(join(target,'pages'))).sort(),
      ['.nojekyll','index.html','manifest.webmanifest','public','src','sw.js']);
    const pageHtml = await readFile(join(target,'pages','index.html'),'utf8');
    assert.match(pageHtml,/src="\.\/src\/main\.js"/);
    assert.match(pageHtml,/connect-src [^"]+vsmmpccqaywetuiyhevm\.supabase\.co/);
    assert.match(pageHtml,/img-src [^;"]+https:\/\/tms-pnoa-ma\.idee\.es/);
    assert.match(pageHtml,/img-src [^;"]+data: blob:/);
    assert.match(pageHtml,/connect-src [^;"]+https:\/\/tms-pnoa-ma\.idee\.es/);
    for (const resource of ['pdf.min.mjs','pdf.worker.min.mjs','LICENSE','standard_fonts/LiberationSans-Regular.ttf','wasm/openjpeg.wasm']) {
      assert.ok((await readFile(join(target,'pages','public','pdfjs',resource))).length > 0);
    }
    assert.ok((await readFile(join(target,'pages','src','pdf-viewer.js'),'utf8')).includes('showPdfViewer'));
    for (const resource of ['maplibre-gl.mjs','maplibre-gl-worker.mjs','maplibre-gl.css','LICENSE.txt']) {
      assert.ok((await readFile(join(target,'pages','public','maplibre',resource))).length > 0);
    }
    assert.match(await readFile(join(target,'pages','src','visor-itinerario','escena.js'),'utf8'),/\.\.\/\.\.\/public\/maplibre\/maplibre-gl-worker\.mjs/);
    assert.match(await readFile(join(target,'edge','upgrade-from-v11.sql'),'utf8'),/CREATE TABLE calvario\.event_itineraries/);
    assert.match(await readFile(join(target,'edge','upgrade-from-v14.sql'),'utf8'),/ADD COLUMN profile_photo/);
    assert.match(await readFile(join(target,'edge','upgrade-from-v15.sql'),'utf8'),/ADD COLUMN kind/);
    const { createEdgeHandler } = await import(pathToFileURL(join(target,'edge','supabase','functions','calvario-api','handler.mjs')));
    const mailbox = [];
    const handler = createEdgeHandler(db,{ site,sendMail: async message => mailbox.push(message),background:action => action() });
    const password = 'Prueba-privada-piloto';
    await db.prepare(`
      INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at)
      VALUES ('test','test@example.invalid',?,'Prueba','Corneta','','musician','active',?)
    `).run(await hashPassword(password),new Date().toISOString());

    function request(path,method = 'GET',body,session,allowedOrigin = origin) {
      return handler(new Request(edge + path,{
        method,
        headers:{
          Origin:allowedOrigin,
          ...(body ? { 'Content-Type':'application/json' } : {}),
          ...(session ? { 'X-Calvario-Session':session } : {}),
        },
        body:body ? JSON.stringify(body) : undefined,
      }));
    }

    assert.equal((await request('/health')).status,200);
    const preflight = await request('/api/login','OPTIONS');
    assert.equal(preflight.status,204);
    assert.equal(preflight.headers.get('access-control-allow-origin'),origin);
    assert.equal((await request('/api/session','GET',null,null,'https://otro.invalid')).status,403);
    assert.equal((await request('/api/dashboard')).status,401);
    const login = await request('/api/login','POST',{ email:'test@example.invalid',password });
    assert.equal(login.status,200);
    assert.equal(login.headers.has('set-cookie'),false);
    const { sessionToken } = await login.json();
    assert.match(sessionToken,/^[a-f0-9]{64}$/);
    const stored = await db.prepare('SELECT expires FROM sessions WHERE token = ?').get(digest(sessionToken));
    assert.ok(stored.expires > Date.now() + 364 * 86400000);
    assert.ok(stored.expires <= Date.now() + 365 * 86400000);
    await db.prepare('UPDATE sessions SET expires = ? WHERE token = ?').run(Date.now() - 1,digest(sessionToken));
    assert.equal((await request('/api/dashboard','GET',null,sessionToken)).status,401);
    await db.prepare('UPDATE sessions SET expires = ? WHERE token = ?').run(stored.expires,digest(sessionToken));
    const data = await request('/api/dashboard','GET',null,sessionToken);
    assert.equal(data.status,200);
    assert.equal((await data.json()).member.id,'test');
    const profile = await request('/api/profile','PUT',{ given_name:'Miembro',family_name:'del piloto',phone:'600 000 000' },sessionToken);
    assert.equal(profile.status,200);
    assert.equal((await profile.json()).name,'Miembro del piloto');
    assert.equal((await (await request('/api/profile','GET',null,sessionToken)).json()).phone,'600 000 000');
    const score = samplePdf();
    await db.exec("INSERT INTO works VALUES ('work','Obra','Autor','Marcha')");
    await db.prepare(`INSERT INTO files(id,work_id,name,instrument,voice,content,digest,approved)
      VALUES ('file','work','piloto.pdf','Corneta','',?,?,1)`).run(score,digest(score));
    const zip = await request('/api/scores/export','POST',{},sessionToken);
    assert.equal(zip.status,200);
    assert.deepEqual(Object.keys(unzipSync(new Uint8Array(await zip.arrayBuffer()))),['001-piloto.pdf']);
    assert.equal((await request('/api/account/forgot','POST',{ email:'test@example.invalid' })).status,202);
    assert.match(mailbox[0].text,/https:\/\/antoniomc12\.github\.io\/bct_calvario\/#\/restablecer\//);
    assert.equal((await request('/api/logout','POST',{},sessionToken)).status,200);
    assert.equal((await request('/api/dashboard','GET',null,sessionToken)).status,401);

    const manualHandler = createEdgeHandler(db,{ site,allowManualRequests:true });
    const manual = (path,method = 'GET',body,token) => manualHandler(new Request(edge + '/api' + path,{
      method,headers:{ Origin:origin,'Content-Type':'application/json',...(token ? { 'X-Calvario-Session':token } : {}) },
      ...(body ? { body:JSON.stringify(body) } : {}),
    }));
    const availability = await (await manual('/session')).json();
    assert.equal(availability.mailEnabled,false);
    assert.equal(availability.accessRequestsEnabled,true);
    const input={ email:'nuevo@example.invalid',password,name:'Nuevo músico',instrument:'Corneta',voice:'' };
    await db.prepare("UPDATE members SET role = 'director' WHERE id = 'test'").run();
    assert.equal((await manual('/request-access','POST',{ ...input,password:'corta' })).status,422);
    const signup = await manual('/request-access','POST',input);
    assert.equal(signup.status,201);
    const pendingToken=(await signup.json()).sessionToken;
    const pending=(await (await manual('/session','GET',null,pendingToken)).json()).member;
    assert.equal(pending.status,'pending');
    assert.equal(pending.needsEmailVerification,false);
    assert.equal((await manual('/dashboard','GET',null,pendingToken)).status,403);
    assert.equal((await manual('/profile','GET',null,pendingToken)).status,403);
    assert.equal((await manual('/request-access','POST',input)).status,409);
    assert.equal((await manual('/requests/' + pending.id,'PUT',{ status:'active' },pendingToken)).status,403);
    const managerToken=(await (await manual('/login','POST',{ email:'test@example.invalid',password })).json()).sessionToken;
    const managerData = await (await manual('/dashboard','GET',null,managerToken)).json();
    assert.equal(managerData.pendingAccessRequests,1);
    assert.equal(managerData.notices.filter(notice => notice.kind === 'access_request').length,1);
    assert.equal((await manual('/requests/' + pending.id,'PUT',{ status:'active' },managerToken)).status,200);
    assert.deepEqual(await (await manual('/management/request-count','GET',null,managerToken)).json(),{ pending:0 });
    assert.equal((await manual('/dashboard','GET',null,pendingToken)).status,200);
    assert.equal((await db.prepare('SELECT email_verified_at FROM members WHERE id = ?').get(pending.id)).email_verified_at,null);
    const disabled = createEdgeHandler(db,{ site });
    assert.equal((await disabled(new Request(edge + '/api/request-access',{
      method:'POST',headers:{ Origin:origin,'Content-Type':'application/json' },body:JSON.stringify({ ...input,email:'otro@example.invalid' }),
    }))).status,503);
  } finally {
    await close();
    await rm(directory,{ recursive:true,force:true });
  }
});
