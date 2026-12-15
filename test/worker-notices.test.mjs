import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

test('los recordatorios muestran título y minutos y la cancelación conserva el texto genérico',async () => {
  const script = await readFile(new URL('../sw.js',import.meta.url),'utf8');
  const self = { registration:{ scope:'https://demo.invalid/' },addEventListener() {} };
  const message = runInNewContext(script + '\nnotificationText',{ self,URL });
  const reminder = { title:'Ensayo de prueba', rehearsal:true, minutes:15 };
  const payload = { kind:'event_reminder', reminder };
  assert.deepEqual([...message(payload)],['Recordatorio de ensayo','«Ensayo de prueba» empieza en 15 minutos.']);
  reminder.minutes = 1;
  assert.equal(message(payload)[1],'«Ensayo de prueba» empieza en 1 minuto.');
  reminder.minutes = 0;
  assert.doesNotMatch(message(payload)[1],/Ensayo de prueba/);
  assert.deepEqual([...message({ kind:'event_cancelled',reminder })],['Evento cancelado','Consulta los detalles de la cancelación en Calvario.']);
});
