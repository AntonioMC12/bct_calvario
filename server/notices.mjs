import { eventById, notify, resolveAudience } from './events.mjs';
import { requireThat, text } from './http.mjs';
import { transaction } from './store.mjs';
import { parseNoticeText, plainNoticeText } from '../src/notice-text.js';
import { canManage } from '../src/roles.js';

export function noticeAudience(db) {
  return db.prepare("SELECT id, name, instrument, voice FROM members WHERE status = 'active' AND email IS NOT NULL ORDER BY name, id").all();
}

export async function notifyAccessRequest(db) {
  const recipients = await db.prepare(
    "SELECT id FROM members WHERE status = 'active' AND role = 'director' AND email IS NOT NULL"
  ).all();
  if (recipients.length) {
    await notify(db,'Nueva solicitud de acceso','Se ha recibido una solicitud de incorporación a la banda.',null,null,
      { recipients, kind:'access_request' });
  }
}

function validatePoll(input) {
  requireThat(typeof input?.multiple === 'boolean' && Array.isArray(input.options) &&
    input.options.length >= 2 && input.options.length <= 10,422,'Añade entre 2 y 10 opciones a la encuesta.');
  const question = text(input.question,200,'Pregunta',true);
  const options = input.options.map((option,index) => text(option,120,'Opción ' + (index + 1),true));
  requireThat(new Set(options.map(option => option.normalize('NFC').toLocaleLowerCase('es'))).size === options.length,422,
    'Cada opción de respuesta debe ser distinta.');
  return { question, options, multiple:input.multiple };
}

export async function publishNotice(db, author, input) {
  const title = text(input.title,120,'Asunto',true);
  const poll = input.poll == null ? null : validatePoll(input.poll);
  const source = text(input.message,4000,'Mensaje',!poll);
  const markup = input.formatted === true && source ? source : null;
  const message = markup ? text(plainNoticeText(parseNoticeText(markup)),4000,'Mensaje',!poll) : source;
  const event = text(input.eventId,64,'Convocatoria') || null;
  return transaction(db, async () => {
    if (event) await eventById(db,event);
    const recipients = input.audience == null ? undefined : resolveAudience(await noticeAudience(db),input.audience);
    return notify(db,title,message,event,author,{ recipients, markup, poll });
  });
}

async function pollAccess(db, noticeId, member) {
  const record = await db.prepare(
    'SELECT n.author_id, i.member_id, c.poll FROM notices n JOIN notice_content c ON c.notice_id = n.id ' +
    'LEFT JOIN inbox i ON i.notice_id = n.id AND i.member_id = ? ' +
    'WHERE n.id = ? AND (i.member_id IS NOT NULL OR n.author_id = ?) AND c.poll IS NOT NULL'
  ).get(member.id,noticeId,canManage(member.role) ? member.id : null);
  requireThat(record,404,'Encuesta no encontrada.');
  return record;
}

export async function pollDetail(db, noticeId, member) {
  const record = await pollAccess(db,noticeId,member);
  const poll = JSON.parse(record.poll);
  const own = await db.prepare('SELECT choices FROM notice_votes WHERE notice_id = ? AND member_id = ?').get(noticeId,member.id);
  let results = null;
  if (own || (record.author_id === member.id && canManage(member.role))) {
    const votes = await db.prepare('SELECT choices FROM notice_votes WHERE notice_id = ?').all(noticeId);
    const counts = poll.options.map(() => 0);
    for (const vote of votes) for (const index of JSON.parse(vote.choices)) counts[index]++;
    results = { total:votes.length, counts };
  }
  return { ...poll, choices:own ? JSON.parse(own.choices) : [], canVote:Boolean(record.member_id), results };
}

export async function voteInPoll(db, noticeId, member, choices) {
  return transaction(db, async () => {
    const record = await pollAccess(db,noticeId,member);
    requireThat(record.member_id,403,'Solo los destinatarios pueden responder la encuesta.');
    const poll = JSON.parse(record.poll);
    requireThat(Array.isArray(choices) && choices.length >= 1 && choices.length <= (poll.multiple ? poll.options.length : 1) &&
      new Set(choices).size === choices.length && choices.every(index => Number.isInteger(index) && index >= 0 && index < poll.options.length),
    422,poll.multiple ? 'Selecciona una o varias opciones válidas.' : 'Selecciona una única opción válida.');
    await db.prepare(
      'INSERT INTO notice_votes(notice_id, member_id, choices) VALUES (?, ?, ?) ' +
      'ON CONFLICT (notice_id, member_id) DO UPDATE SET choices = excluded.choices'
    ).run(noticeId,member.id,JSON.stringify(choices));
    return pollDetail(db,noticeId,member);
  });
}
