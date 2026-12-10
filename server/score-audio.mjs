import { randomUUID } from 'node:crypto';
import { audit } from './events.mjs';
import { requireThat } from './http.mjs';
import { isCurrentScore, scoreAllowed } from './music.mjs';
import { audioContent, sendAudio } from './recordings.mjs';
import { transaction } from './store.mjs';
import { canManageRepertoire } from '../src/roles.js';

const now = () => new Date().toISOString();
export const scoreAudioLeaseMs = 10 * 60000;
export const musicxmlLimit = 5 * 1024 ** 2;

async function activeScore(db,id) {
  const file = await db.prepare(`SELECT f.id, f.instrument, f.voice, f.approved, 0 AS archived
    FROM files f WHERE f.id = ? AND f.work_id IS NOT NULL AND ${isCurrentScore}`).get(id);
  requireThat(file,404,'Partitura publicada no encontrada.');
  return file;
}

export async function changeScoreAudio(db, actor, id, action, input) {
  const { revision } = input;
  const fileAudio = action === 'replace' ? audioContent(input) : null;
  return transaction(db,async () => {
    await activeScore(db,id);
    const row = await db.prepare('SELECT status, revision FROM score_audio WHERE file_id = ?').get(id);
    if (action === 'generate') {
      if (row?.status === 'queued' || row?.status === 'running') return { status:row.status };
      requireThat(!row || (row.status === 'failed' && row.revision === revision),409,'Actualiza el estado de la partitura.');
      await db.prepare(`INSERT INTO score_audio(file_id,status,revision,updated_at) VALUES (?,'queued',?,?)
        ON CONFLICT (file_id) DO UPDATE SET status = 'queued', revision = excluded.revision, updated_at = excluded.updated_at`)
        .run(id,randomUUID(),now());
      await audit(db,actor.id,'score.audio.generate',id);
      return { status:'queued' };
    }
    requireThat(row && row.revision === revision,409,'Actualiza el estado de la partitura.');
    if (action === 'discard') {
      requireThat(row.status === 'review',409,'El audio debe estar pendiente de revisión.');
      await db.prepare('DELETE FROM score_audio WHERE file_id = ?').run(id);
    } else if (action === 'replace') {
      requireThat(row.status === 'review' || row.status === 'failed',409,'El audio debe estar pendiente de revisión o haber fallado.');
      await db.prepare("UPDATE score_audio SET status = 'review', revision = ?, updated_at = ?, audio_mime = ?, content = ? WHERE file_id = ?")
        .run(randomUUID(),now(),fileAudio[1],fileAudio[2],id);
    } else {
      const publish = action === 'publish';
      requireThat(row.status === (publish ? 'review' : 'published'),409,'El estado del audio ya ha cambiado.');
      await db.prepare('UPDATE score_audio SET status = ?, revision = ?, updated_at = ? WHERE file_id = ?')
        .run(publish ? 'published' : 'review',randomUUID(),now(),id);
    }
    await audit(db,actor.id,'score.audio.' + action,id);
    return { id };
  });
}

export async function serveScoreAudio(db, member, id, response, musicxml = false) {
  const manager = canManageRepertoire(member.role);
  requireThat(!musicxml || manager,404,'Archivo no encontrado.');
  const file = await db.prepare(`SELECT f.instrument, f.voice, f.approved, 0 AS archived,
    a.audio_mime, a.${musicxml ? 'musicxml' : 'content'} AS content
    FROM files f JOIN score_audio a ON a.file_id = f.id
    WHERE f.id = ? AND f.work_id IS NOT NULL AND ${isCurrentScore}
      AND (a.status = 'published' OR (a.status = 'review' AND ? = 1))`).get(id,Number(manager));
  requireThat(file?.content && scoreAllowed(file,member),404,'Archivo no encontrado.');
  if (!musicxml) return sendAudio(response,file);
  response.writeHead(200,{
    'Content-Type':'application/vnd.recordare.musicxml',
    'Content-Disposition':"attachment; filename*=UTF-8''partitura.mxl",
    'Content-Length':file.content.length,
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
  }).end(file.content);
}

export function claimScoreAudio(db, timestamp = Date.now()) {
  return transaction(db,async () => {
    const job = await db.prepare(`SELECT f.id, f.content FROM score_audio a JOIN files f ON f.id = a.file_id
      WHERE (a.status = 'queued' OR (a.status = 'running' AND a.expires_at <= ?)) AND ${isCurrentScore}
      ORDER BY a.updated_at, a.file_id LIMIT 1`).get(timestamp);
    if (!job) return null;
    const revision = randomUUID();
    await db.prepare("UPDATE score_audio SET status = 'running', revision = ?, expires_at = ?, updated_at = ? WHERE file_id = ?")
      .run(revision,timestamp + scoreAudioLeaseMs,now(),job.id);
    return { ...job, revision };
  });
}

export async function finishScoreAudio(db, job, output) {
  const [status,mime,content,musicxml] = output ? ['review','audio/mpeg',output.audio,output.musicxml] : ['failed',null,null,null];
  return db.prepare(`UPDATE score_audio SET status = ?, audio_mime = ?, content = ?, musicxml = ?, expires_at = NULL, updated_at = ?
    WHERE file_id = ? AND revision = ? AND status = 'running'`)
    .run(status,mime,content,musicxml,now(),job.id,job.revision);
}
