import { Buffer } from 'node:buffer';
import { audit } from './events.mjs';
import { requireThat, text } from './http.mjs';
import { digest } from './security.mjs';
import { transaction } from './store.mjs';

export const maxAudioBytes = 12 * 1024 ** 2;
const maxAudioBase64 = 4 * Math.ceil(maxAudioBytes / 3);
export const recordingBodyLimit = maxAudioBase64 + 6000;

const workColumns = "w.*, r.audio_name, coalesce(r.youtube, '') AS youtube";

export async function listWorks(db) {
  return db.prepare(`SELECT ${workColumns} FROM works w
    LEFT JOIN work_recordings r ON r.work_id = w.id ORDER BY lower(w.title), w.title, w.id`).all();
}

function youtubeLink(input) {
  const value = text(input,2048,'Enlace de YouTube');
  if (!value) return '';
  let url;
  try { url = new URL(value); } catch { requireThat(false,422,'Introduce un enlace válido a un vídeo de YouTube.'); }
  const youtube = ['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname);
  let video;
  if (youtube && url.pathname === '/watch') video = url.searchParams.get('v');
  else if (youtube) video = url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)\/?$/)?.[1];
  else if (url.hostname === 'youtu.be') video = url.pathname.match(/^\/([\w-]+)\/?$/)?.[1];
  requireThat(url.protocol === 'https:' && !url.username && !url.password && !url.port &&
    /^[\w-]{11}$/.test(video ?? ''),422,'Introduce un enlace válido a un vídeo de YouTube.');
  return 'https://www.youtube.com/watch?v=' + video;
}

export function audioContent(input) {
  const name = text(input.name,180,'Archivo de audio',true);
  requireThat(typeof input.content === 'string' && input.content.length <= maxAudioBase64,422,'Selecciona un audio de hasta 12 MB.');
  const content = Buffer.from(input.content,'base64');
  requireThat(content.length >= 12 && content.length <= maxAudioBytes,422,'Selecciona un archivo de audio válido de hasta 12 MB.');
  const extension = name.split('.').at(-1).toLowerCase();
  const prefix = content.toString('ascii',0,4);
  const mp3 = extension === 'mp3' && (prefix.startsWith('ID3') || (content[0] === 255 && (content[1] & 0xe0) === 0xe0));
  const wav = extension === 'wav' && prefix === 'RIFF' && content.toString('ascii',8,12) === 'WAVE';
  const m4a = extension === 'm4a' && content.toString('ascii',4,8) === 'ftyp';
  requireThat(mp3 || wav || m4a,422,'Sube una grabación en MP3, M4A o WAV.');
  return [name,mp3 ? 'audio/mpeg' : wav ? 'audio/wav' : 'audio/mp4',content,digest(content)];
}

export async function saveRecording(db, actor, id, input) {
  const youtube = youtubeLink(input.youtube);
  const replacing = input.content !== undefined;
  requireThat(input.removeAudio === undefined || typeof input.removeAudio === 'boolean',422,'La opción de retirar audio no es válida.');
  requireThat(!replacing || !input.removeAudio,422,'Elige entre sustituir el audio o retirarlo.');
  const audio = replacing ? audioContent(input) : [null,null,null,null];
  const changeAudio = Number(replacing || input.removeAudio === true);
  return transaction(db, async () => {
    requireThat(await db.prepare('SELECT 1 FROM works WHERE id = ?').get(id),404,'Obra no encontrada.');
    await db.prepare(`INSERT INTO work_recordings(work_id, youtube, audio_name, audio_mime, content, digest)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (work_id) DO UPDATE SET youtube = excluded.youtube,
        audio_name = CASE WHEN ? = 1 THEN excluded.audio_name ELSE work_recordings.audio_name END,
        audio_mime = CASE WHEN ? = 1 THEN excluded.audio_mime ELSE work_recordings.audio_mime END,
        content = CASE WHEN ? = 1 THEN excluded.content ELSE work_recordings.content END,
        digest = CASE WHEN ? = 1 THEN excluded.digest ELSE work_recordings.digest END
    `).run(id,youtube,...audio,changeAudio,changeAudio,changeAudio,changeAudio);
    await audit(db,actor.id,'work.recording',id);
    return { id };
  });
}

export async function serveRecording(db, id, response) {
  const audio = await db.prepare('SELECT audio_mime, content FROM work_recordings WHERE work_id = ? AND content IS NOT NULL').get(id);
  requireThat(audio,404,'Esta obra no tiene grabación.');
  sendAudio(response,audio);
}

export function sendAudio(response,audio) {
  response.writeHead(200,{
    'Content-Type':audio.audio_mime,
    'Content-Length':audio.content.length,
    'Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff',
  }).end(audio.content);
}
