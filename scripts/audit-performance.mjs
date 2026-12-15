// RNF06. Solo datos sintéticos en memoria y HTTP de bucle local.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { openDatabase } from '../server/db.mjs';
import { startSession } from '../server/security.mjs';
import { createAppServer } from './serve.mjs';

const db = openDatabase(':memory:');
const server = createAppServer(db,{ sendMail:null });
const member = randomUUID();
const stamp = Date.now();
db.prepare(`INSERT INTO members(id,email,password,name,instrument,voice,role,status,created_at)
  VALUES (?,'test@demo.invalid','demo','Prueba','Corneta','Primera','director','active',?)`)
  .run(member,new Date(stamp).toISOString());
const cookie = 'calvario_session=' + await startSession(db,member);
const event = db.prepare(`INSERT INTO events(id,title,type,starts,ends,location,town,meeting,description)
  VALUES (?,?,'Ensayo',?,?,'Local','Pueblo','','Convocatoria de prueba')`);
const notice = db.prepare('INSERT INTO notices VALUES (?,?,?,?,?,?)');
const inbox = db.prepare('INSERT INTO inbox VALUES (?,?,NULL)');
const work = db.prepare('INSERT INTO works VALUES (?,?,?,?)');
const day = 86400000;
let first;
function season(year) {
  for (let i = 0; i < 120; i++) {
    const id = randomUUID();
    first ??= id;
    const time = stamp - (365 * year + i * 3) * day;
    const start = new Date(time).toISOString();
    event.run(id,'Ensayo ' + i,start,new Date(time + 3600000).toISOString());
    work.run(randomUUID(),'Obra ' + i,'Autor','Marcha');
    for (let n = 0; n < 3; n++) {
      const key = randomUUID();
      notice.run(key,'Aviso ' + n,'Mensaje de prueba. '.repeat(8),start,id,member);
      inbox.run(key,member);
    }
  }
}

async function measure(route,years,body) {
  const times = [];
  let bytes;
  for (let i = 0; i <= 20; i++) {
    const before = performance.now();
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + route,{
      headers:{cookie,'Content-Type':'application/json'},
      method:body ? 'POST' : 'GET',body:JSON.stringify(body),
    });
    const data = await response.text();
    const elapsed = performance.now() - before;
    assert.equal(response.status,200,data.slice(0,120));
    const result = JSON.parse(data);
    if (route === 'dashboard') {
      assert.equal(result.events.length,years * 120);
      assert.equal(result.notices.length,years * 360);
      assert.equal(result.works.length,years * 120);
    }
    bytes = Buffer.byteLength(data);
    if (i) times.push(elapsed);
  }
  times.sort((a,b) => a - b);
  console.log(years,route.split('/')[0],bytes,'bytes, P95',times[18].toFixed(1),'ms');
  assert.ok(times[18] < 2000,'Objetivo local de 2 s superado');
}

try {
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  for (let i = 1; i <= 5; i++) {
    season(i - 1);
    if (i !== 1 && i !== 5) continue;
    await measure('dashboard',i);
    await measure('events/' + first,i);
    await measure('reports/attendance',i,{
      from:new Date(stamp - 360 * day).toISOString().slice(0,10),to:new Date(stamp).toISOString().slice(0,10),type:'',
    });
  }
} finally {
  server.close();
  db.close();
}
