import { randomUUID } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { transaction } from './store.mjs';
import { choice, HttpError, integer, requireThat, text } from './http.mjs';
import { canRespondToEvent, madridInstant } from '../src/time.js';
import { canManage, canManageEvents, canTakeAttendance } from '../src/roles.js';
import { normalizeItinerary } from '../src/itinerary.js';

export const types = ['Ensayo', 'Actuación', 'Reunión', 'Procesión', 'Certamen', 'Concierto'];
export const eventNoticeTitles = Object.freeze({
  event_created:'Nueva convocatoria',
  event_reminder:'Recordatorio de evento',
  event_rescheduled:'Cambio de horario',
  event_cancelled:'Evento cancelado',
});
const now = () => new Date().toISOString();
const invited = 'e.restricted = 0 OR em.member_id IS NOT NULL';

export async function eventAudience(db) {
  return db.prepare("SELECT id, name, instrument, voice FROM members WHERE status = 'active' ORDER BY name, id").all();
}

export function resolveAudience(roster, audience) {
  requireThat(Array.isArray(audience?.members) && audience.members.length <= 1000 &&
    Array.isArray(audience?.instruments) && audience.instruments.length <= 1000, 422, 'Los destinatarios no son válidos.');
  const ids = new Set(audience.members.map(value => text(value,64,'Componente',true)));
  const instruments = new Set(audience.instruments.map(value => text(value,80,'Instrumento',true)));
  const activeIds = new Set(roster.map(member => member.id));
  const activeInstruments = new Set(roster.map(member => member.instrument));
  requireThat([...ids].every(id => activeIds.has(id)) && [...instruments].every(group => activeInstruments.has(group)),
  422, 'Algún destinatario ya no está disponible. Vuelve a abrir el formulario.');
  const selected = roster.filter(member => ids.has(member.id) || instruments.has(member.instrument));
  requireThat(selected.length, 422, 'Selecciona al menos un miembro o un grupo de instrumentos.');
  return selected;
}

async function saveAudience(db, eventId, audience) {
  const selected = resolveAudience(await eventAudience(db),audience);
  const insert = db.prepare('INSERT INTO event_members(event_id, member_id) VALUES (?, ?)');
  for (const member of selected) await insert.run(eventId,member.id);
}

export async function audit(db, actor, action, target) {
  await db.prepare('INSERT INTO audit(actor_id, action, target, created_at) VALUES (?, ?, ?, ?)').run(actor, action, target, now());
}

export async function notify(db, title, message, event = null, author = null, publication) {
  const id = randomUUID();
  return transaction(db, async () => {
    await db.prepare('INSERT INTO notices VALUES (?, ?, ?, ?, ?, ?)').run(id, title, message, now(), event, author);
    if (publication) await db.prepare('INSERT INTO notice_content(notice_id, markup, poll, kind) VALUES (?, ?, ?, ?)')
      .run(id,publication.markup ?? null,publication.poll ? JSON.stringify(publication.poll) : null,publication.kind ?? 'message');
    if (publication?.recipients) {
      const insert = db.prepare('INSERT INTO inbox(notice_id, member_id) VALUES (?, ?)');
      for (const member of publication.recipients) await insert.run(id,member.id);
      return id;
    }
    await db.prepare(`
      INSERT INTO inbox(notice_id, member_id)
      SELECT ?, m.id FROM members m WHERE m.status = 'active' AND m.email IS NOT NULL
        AND (CAST(? AS TEXT) IS NULL OR EXISTS (
          SELECT 1 FROM events e LEFT JOIN event_members em ON em.event_id = e.id AND em.member_id = m.id
          WHERE e.id = ? AND (${invited})
        ))
    `).run(id, event, event);
    return id;
  });
}

export async function sendDueReminders(db, timestamp = now()) {
  const pending = await db.prepare(`
    SELECT id, title, meeting, location, version FROM events
    WHERE cancelled = 0 AND reminder_sent = 0 AND reminder_minutes IS NOT NULL
      AND starts > ? AND (unixepoch(starts) - reminder_minutes * 60) <= unixepoch(?)
  `).all(timestamp, timestamp);
  if (!pending.length) return;
  await transaction(db, async () => {
    const mark = db.prepare('UPDATE events SET reminder_sent = 1 WHERE id = ? AND version = ? AND reminder_sent = 0 AND cancelled = 0');
    for (const event of pending) {
      if ((await mark.run(event.id,event.version)).changes) {
        await notify(db, eventNoticeTitles.event_reminder, [event.title, event.meeting || event.location].filter(Boolean).join(' · '), event.id);
      }
    }
  });
}

export async function eventById(db, id, { lock = false } = {}) {
  const event = await db.prepare('SELECT * FROM events WHERE id = ?' +
    (lock && db.dialect === 'postgres' ? ' FOR UPDATE' : '')).get(id);
  requireThat(event, 404, 'No se encuentra el evento.');
  return event;
}

export async function eventList(db, member) {
  return await db.prepare(`
    SELECT e.*, coalesce(i.value, 'unset') AS intention, coalesce(i.reason, '') AS reason,
      coalesce(i.version, 0) AS intention_version, coalesce(p.value,'unset') AS presence,
      CASE WHEN ${invited} THEN 1 ELSE 0 END AS invited
    FROM events e
    LEFT JOIN intentions i ON i.event_id = e.id AND i.member_id = ?
    LEFT JOIN presence p ON p.event_id = e.id AND p.member_id = ?
    LEFT JOIN event_members em ON em.event_id = e.id AND em.member_id = ?
    WHERE (${invited}) OR ? = 1 OR (? = 1 AND e.roll_call = 1)
    ORDER BY starts, id
  `).all(member.id, member.id, member.id, Number(canManageEvents(member.role)), Number(canTakeAttendance(member.role)));
}

export async function invitedToEvent(db, event, memberId) {
  return !event.restricted || Boolean(await db.prepare('SELECT 1 FROM event_members WHERE event_id = ? AND member_id = ?')
    .get(event.id, memberId));
}

export async function visibleEvent(db, member, id) {
  const event = await eventById(db, id);
  event.invited = Number(await invitedToEvent(db, event, member.id));
  requireThat(event.invited || canManageEvents(member.role) || (canTakeAttendance(member.role) && event.roll_call),
    404, 'No se encuentra el evento.');
  return event;
}

export async function eventDetail(db, member, id) {
  const event = await visibleEvent(db, member, id);
  const management = Number(canManage(member.role));
  const own = await db.prepare('SELECT value AS intention, reason, version AS intention_version FROM intentions WHERE event_id = ? AND member_id = ?')
    .get(id, member.id);
  const roster = await db.prepare(`
    SELECT m.id, m.name, m.instrument, m.voice, m.status = 'active' AS active, coalesce(i.value, 'unset') AS intention,
      CASE WHEN ? = 1 THEN coalesce(p.value,'unset') END AS presence,
      CASE WHEN ? = 1 THEN p.updated_at END AS presence_version,
      CASE WHEN ? = 1 THEN i.reason END AS reason,
      CASE WHEN ? = 1 THEN coalesce(i.version, 0) END AS intention_version
    FROM members m
    LEFT JOIN intentions i ON i.member_id = m.id AND i.event_id = ?
    LEFT JOIN presence p ON p.member_id = m.id AND p.event_id = ?
    LEFT JOIN event_members em ON em.member_id = m.id AND em.event_id = ?
    WHERE (? = 0 OR em.member_id IS NOT NULL)
      AND (m.status = 'active' OR i.member_id IS NOT NULL OR p.member_id IS NOT NULL)
    ORDER BY m.instrument, m.voice, m.name
  `).all(Number(canTakeAttendance(member.role)), Number(canTakeAttendance(member.role)), management, management, id, id, id, event.restricted);
  const attachments = await db.prepare('SELECT id, name, length(content) AS bytes FROM files WHERE event_id = ?').all(id);
  const repertoire = await db.prepare(`SELECT w.*, r.audio_name, coalesce(r.youtube, '') AS youtube
    FROM event_repertoire e JOIN works w ON w.id = e.work_id LEFT JOIN work_recordings r ON r.work_id = w.id
    WHERE e.event_id = ? ORDER BY e.position`).all(id);
  const route = event.type === 'Procesión'
    ? await db.prepare('SELECT name, content FROM event_itineraries WHERE event_id = ?').get(id) : null;
  const itinerary = route ? { name:route.name, ...JSON.parse(route.content) } : null;
  return { event: { ...event, intention: 'unset', reason: '', intention_version: 0, ...own }, roster, attachments, repertoire, itinerary };
}

async function saveEventRepertoire(db, eventId, ids) {
  requireThat(Array.isArray(ids) && ids.length <= 100 && ids.every(id => typeof id === 'string' && /^[\w-]{1,64}$/.test(id)) &&
    new Set(ids).size === ids.length, 422, 'Selecciona hasta 100 obras distintas del repertorio.');
  await db.prepare('DELETE FROM event_repertoire WHERE event_id = ?').run(eventId);
  const add = db.prepare(`INSERT INTO event_repertoire(event_id, work_id, position)
    SELECT ?, id, ? FROM works WHERE id = ?`);
  for (const [position,id] of ids.entries()) {
    requireThat((await add.run(eventId,position,id)).changes, 422, 'Una de las obras ya no está en el repertorio.');
  }
}
export async function attendanceReport(db, input) {
  const from = text(input.from, 10, 'Desde', true);
  const to = text(input.to, 10, 'Hasta', true);
  const start = madridInstant(from + 'T00:00');
  const last = madridInstant(to + 'T00:00');
  requireThat(start && last && from <= to && Date.parse(last) - Date.parse(start) < 367 * 86400000,
    422, 'Selecciona un intervalo válido de hasta un año.');
  const endDay = new Date(Date.parse(to + 'T00:00:00Z') + 86400000).toISOString().slice(0,10);
  const end = madridInstant(endDay + 'T00:00');
  requireThat(end,422,'La fecha final no es válida.');
  const type = choice(input.type ?? '', ['',...types], 'Tipo');
  const rows = await db.prepare(`
    WITH selected_events AS (
      SELECT id, title, type, starts FROM events
      WHERE cancelled = 0 AND roll_call = 1 AND starts >= ? AND starts < ? AND starts <= ? AND (? = '' OR type = ?)
    ), marks AS (
      SELECT i.event_id, i.member_id FROM intentions i JOIN selected_events e ON e.id = i.event_id
      UNION
      SELECT p.event_id, p.member_id FROM presence p JOIN selected_events e ON e.id = p.event_id
    )
    SELECT e.id, e.title, e.type, e.starts, m.instrument, m.voice, count(m.id) AS recorded,
      sum(CASE WHEN i.value = 'yes' THEN 1 ELSE 0 END) AS yes,
      sum(CASE WHEN i.value = 'no' THEN 1 ELSE 0 END) AS no,
      sum(CASE WHEN p.value = 'present' THEN 1 ELSE 0 END) AS present,
      sum(CASE WHEN p.value = 'absent' THEN 1 ELSE 0 END) AS absent
    FROM selected_events e LEFT JOIN marks r ON r.event_id = e.id
    LEFT JOIN members m ON m.id = r.member_id
    LEFT JOIN intentions i ON i.event_id = e.id AND i.member_id = m.id
    LEFT JOIN presence p ON p.event_id = e.id AND p.member_id = m.id
    GROUP BY e.id, e.title, e.type, e.starts, m.instrument, m.voice
    ORDER BY e.starts DESC, e.id, m.instrument, m.voice
  `).all(start,end,now(),type,type);
  return { from, to, type, rows };
}

export async function saveEvent(db, actor, input, id) {
  const title = text(input.title, 120, 'Título', true);
  const type = choice(input.type, types, 'Tipo');
  const starts = madridInstant(text(input.starts, 16, 'Inicio', true));
  const ends = madridInstant(text(input.ends, 16, 'Fin', true));
  requireThat(starts && ends, 422, 'Indica fechas y horas válidas y sin ambigüedad en la hora de Madrid.');
  requireThat(ends > starts, 422, 'El final aproximado debe ser posterior al inicio.');
  const location = text(input.location, 200, 'Lugar');
  const town = text(input.town, 120, 'Localidad');
  const meeting = text(input.meeting, 200, 'Punto de encuentro');
  const description = text(input.description, 3000, 'Descripción');
  const minutes = input.reminder_minutes == null ? null : integer(input.reminder_minutes, 1, 10080, 'Antelación');
  requireThat(input.roll_call === undefined || typeof input.roll_call === 'boolean', 422, 'La opción de pasar lista no es válida.');
  let itinerary;
  if (input.itinerary != null) {
    requireThat(type === 'Procesión', 422, 'El itinerario solo se puede adjuntar a una procesión.');
    const name = text(input.itinerary.name,160,'Nombre del archivo',true);
    try {
      itinerary = { name, content:JSON.stringify(normalizeItinerary(input.itinerary)) };
    } catch (error) {
      throw new HttpError(422,error.message);
    }
  }

  return transaction(db, async () => {
    if (!id) {
      id = randomUUID();
      await db.prepare(`
        INSERT INTO events(id, title, type, starts, ends, location, town, meeting, description, reminder_minutes, roll_call, restricted, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, title, type, starts, ends, location, town, meeting, description, minutes,
        Number(input.roll_call ?? true), Number(input.audience != null), actor.id);
      if (input.audience != null) await saveAudience(db, id, input.audience);
      await notify(db, eventNoticeTitles.event_created, title, id, actor.id);
      await audit(db, actor.id, 'event.create', id);
    } else {
      const event = await eventById(db, id, { lock:true });
      requireThat(!event.cancelled, 409, 'El evento está cancelado.');
      requireThat(input.version === event.version, 409, 'El evento cambió. Vuelve a abrirlo para editarlo.');
      const timeChanged = event.starts !== starts || event.ends !== ends;
      const reminderSent = event.starts === starts && event.reminder_minutes === minutes ? event.reminder_sent : 0;
      const rollCall = Number(input.roll_call ?? event.roll_call);
      if (event.roll_call && !rollCall) {
        const marks = await db.prepare("SELECT 1 FROM presence WHERE event_id = ? AND value <> 'unset' LIMIT 1").get(id);
        requireThat(!marks, 409, 'Este evento ya tiene presencias registradas y debe conservar la lista.');
      }
      await db.prepare(`
        UPDATE events SET title = ?, type = ?, starts = ?, ends = ?, location = ?, town = ?, meeting = ?,
          description = ?, reminder_minutes = ?, reminder_sent = ?, roll_call = ?, version = version + 1 WHERE id = ?
      `).run(title, type, starts, ends, location, town, meeting, description, minutes, reminderSent, rollCall, id);
      if (timeChanged) await notify(db, eventNoticeTitles.event_rescheduled, title + ' tiene un nuevo horario. Consulta la convocatoria.', id, actor.id);
      await audit(db, actor.id, 'event.update', id);
    }
    if (input.repertoire !== undefined) await saveEventRepertoire(db,id,input.repertoire);
    if (itinerary) await db.prepare(`
      INSERT INTO event_itineraries(event_id, name, content) VALUES (?, ?, ?)
      ON CONFLICT(event_id) DO UPDATE SET name = excluded.name, content = excluded.content
    `).run(id,itinerary.name,itinerary.content);
    if (input.itinerary === null) await db.prepare('DELETE FROM event_itineraries WHERE event_id = ?').run(id);
    return await eventById(db, id);
  });
}

export async function cancelEvent(db, actor, id, version) {
  return transaction(db, async () => {
    const event = await eventById(db, id, { lock:true });
    if (event.cancelled) return event;
    requireThat(event.version === version, 409, 'El evento cambió. Revisa la convocatoria antes de cancelarla.');
    await db.prepare('UPDATE events SET cancelled = 1, version = version + 1 WHERE id = ?').run(id);
    await notify(db, eventNoticeTitles.event_cancelled, event.title + ' ha sido cancelado.', id, actor.id);
    await audit(db, actor.id, 'event.cancel', id);
    return await eventById(db, id);
  });
}

export async function confirmEventNotices(db, eventId, memberId) {
  const confirmed = await db.prepare(`
    UPDATE inbox SET read_at = ? WHERE member_id = ? AND read_at IS NULL
      AND notice_id IN (SELECT id FROM notices WHERE event_id = ?)
    RETURNING notice_id AS id, read_at
  `).all(now(),memberId,eventId);
  return { confirmed };
}

export async function saveIntention(db, actor, eventId, memberId, input) {
  const correction = actor.id !== memberId;
  requireThat(!correction || canManage(actor.role), 403, 'Tu perfil no puede corregir respuestas ajenas.');
  const value = choice(input.value, ['yes','no','unset'], 'Intención');
  const suppliedReason = value === 'no' ? text(input.reason, 500, 'Motivo') : '';
  const key = text(input.key, 80, 'Identificador de solicitud') || null;
  integer(input.version, 0, Number.MAX_SAFE_INTEGER, 'Versión');
  return transaction(db, async () => {
    const event = await eventById(db, eventId);
    requireThat(await invitedToEvent(db,event,memberId), 404, 'No se encuentra la convocatoria para este componente.');
    const member = await db.prepare("SELECT id FROM members WHERE id = ? AND status = 'active'").get(memberId);
    requireThat(member, 404, 'El componente no está activo.');
    const current = await db.prepare('SELECT * FROM intentions WHERE event_id = ? AND member_id = ?').get(eventId, memberId);
    const version = current?.version ?? 0;
    const reason = correction ? (value === 'no' ? current?.reason ?? '' : '') : suppliedReason;
    if (key && current?.request_key === key && version === input.version + 1 &&
      current.updated_by === actor.id && current.value === value && current.reason === reason) {
      return { value, reason, version };
    }
    if (!correction) requireThat(canRespondToEvent(event), 409,
      'El plazo de respuesta ha terminado o la convocatoria está cancelada.', 'closed');
    requireThat(version === input.version, 409, 'La respuesta se ha modificado desde que la abriste.', 'conflict');
    if (!correction && value !== 'unset') await confirmEventNotices(db,eventId,memberId);
    if (current?.value === value && current.reason === reason) return { value, reason, version };
    await db.prepare(`
      INSERT INTO intentions VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(event_id,member_id) DO UPDATE SET value = excluded.value, reason = excluded.reason,
        version = excluded.version, updated_by = excluded.updated_by, updated_at = excluded.updated_at,
        request_key = excluded.request_key
    `).run(eventId, memberId, value, reason, version + 1, actor.id, now(), key);
    if (correction) await audit(db, actor.id, 'intention.correct', eventId + '/' + memberId);
    return { value, reason, version: version + 1 };
  });
}

export async function savePresence(db, actor, eventId, input) {
  return transaction(db, async () => {
    const event = await eventById(db, eventId, { lock:true });
    requireThat(event.roll_call, 409, 'La lista de presencia no está habilitada para este evento.');
    requireThat(!event.cancelled && event.starts <= now(), 409,
      'La lista de presencia se abre al empezar un evento sin cancelar.');
    requireThat(Array.isArray(input.rows) && input.rows.length <= 1000, 422, 'Lista de presencia no válida.');
    const member = db.prepare("SELECT id FROM members WHERE id = ? AND status = 'active'");
    const revision = db.prepare('SELECT updated_at FROM presence WHERE event_id = ? AND member_id = ?');
    const save = db.prepare(`
      INSERT INTO presence VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(event_id,member_id) DO UPDATE SET value = excluded.value,
        updated_by = excluded.updated_by, updated_at = excluded.updated_at
    `);
    for (const row of input.rows) {
      const id = text(row?.id, 64, 'Componente', true);
      const value = choice(row?.value, ['present','absent','unset'], 'Presencia');
      requireThat(await member.get(id), 404, 'El componente no está activo.');
      requireThat(await invitedToEvent(db,event,id), 404, 'El componente no está convocado.');
      const current = (await revision.get(eventId,id))?.updated_at ?? null;
      requireThat((row.version ?? null) === current,409,
        'La lista ha cambiado. Revisa las presencias antes de guardar.', 'presence_conflict');
      // La marca debe avanzar incluso con dos escrituras en el mismo milisegundo.
      const stamp = Math.max(Date.now(), (Date.parse(current) || 0) + 1);
      await save.run(eventId, id, value, actor.id, new Date(stamp).toISOString());
    }
    if (input.rows.length) await audit(db, actor.id, 'presence.update', eventId);
    return { saved: input.rows.length };
  });
}

export function calendarFile(event) {
  const field = value => value.replaceAll('\\', '\\\\').replace(/\r\n|[\r\n]/g, '\\n').replace(/[;,]/g, '\\$&');
  const utc = iso => iso.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Calvario//Calendario//ES', 'BEGIN:VEVENT',
    'UID:' + event.id + '@calvario', 'DTSTAMP:' + utc(now()), 'DTSTART:' + utc(event.starts), 'DTEND:' + utc(event.ends),
    'SUMMARY:' + field(event.title), 'LOCATION:' + field([event.location, event.town].filter(Boolean).join(', ')),
    'DESCRIPTION:' + field(event.description), 'STATUS:' + (event.cancelled ? 'CANCELLED' : 'CONFIRMED'),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(line => {
    let output = '';
    let bytes = 0;
    for (const char of line) {
      const size = Buffer.byteLength(char);
      if (bytes + size > 75) {
        output += '\r\n ';
        bytes = 1;
      }
      bytes += size;
      output += char;
    }
    return output;
  }).join('\r\n') + '\r\n';
}
