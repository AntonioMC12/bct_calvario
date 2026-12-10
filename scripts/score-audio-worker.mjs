import { execFile } from 'node:child_process';
import { access, mkdtempDisposable, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { openData } from '../server/data.mjs';
import { audioContent, maxAudioBytes } from '../server/recordings.mjs';
import { claimScoreAudio, finishScoreAudio, musicxmlLimit } from '../server/score-audio.mjs';

const exec = promisify(execFile);

async function outputFile(path, limit) {
  const { size } = await stat(path);
  if (!size || size > limit) throw new Error('El archivo generado supera el límite o está vacío.');
  return readFile(path);
}

export async function convertScore(pdf, { audiveris, musescore }) {
  await using folder = await mkdtempDisposable(join(tmpdir(),'calvario-score-'));
  const pdfPath = join(folder.path,'partitura.pdf');
  const audioPath = join(folder.path,'partitura.mp3');
  const environment = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(path|home|userprofile|localappdata|appdata|temp|tmp|tmpdir|systemroot|windir|lang|lc_.*|display|xauthority|xdg_.*|tessdata_prefix)$/i.test(key)));
  const options = { cwd:folder.path, windowsHide:true, maxBuffer:4 * 1024 ** 2, env:environment };
  await writeFile(pdfPath,pdf,{ mode:0o600 });
  await exec(audiveris,['-batch','-transcribe','-export','-output',folder.path,'--',pdfPath],
    { ...options, timeout:4 * 60000 });
  const files = (await readdir(folder.path)).filter(name => name.toLowerCase().endsWith('.mxl'));
  if (files.length !== 1) throw new Error('El PDF debe producir una única partitura MusicXML.');
  const musicxmlPath = join(folder.path,files[0]);
  const musicxml = await outputFile(musicxmlPath,musicxmlLimit);
  const rendererEnv = process.platform === 'linux' ? { ...environment, QT_QPA_PLATFORM:'offscreen' } : environment;
  await exec(musescore,['-o',audioPath,musicxmlPath],{ ...options, timeout:2 * 60000, env:rendererEnv });
  const audio = await outputFile(audioPath,maxAudioBytes);
  audioContent({ name:'partitura.mp3', content:audio.toString('base64') });
  return { audio, musicxml };
}

export async function processScoreAudio(db, convert) {
  const job = await claimScoreAudio(db);
  if (!job) return false;
  let output;
  try {
    output = await convert(job.content);
  } catch {
    console.error('Falló la conversión de la partitura ' + job.id + '. Comprueba el PDF y el conversor.');
  }
  await finishScoreAudio(db,job,output);
  return true;
}

async function run() {
  const audiveris = process.env.CALVARIO_AUDIVERIS;
  const musescore = process.env.CALVARIO_MUSESCORE;
  if (![audiveris,musescore].every(path => path && isAbsolute(path))) {
    throw new Error('Configura CALVARIO_AUDIVERIS y CALVARIO_MUSESCORE con rutas absolutas.');
  }
  await Promise.all([access(audiveris),access(musescore)]);
  const demo = process.argv.includes('--demo');
  const once = process.argv.includes('--once');
  const db = await openData(demo ? process.env.CALVARIO_DEMO_DB || 'data/demo.sqlite' : undefined,{ demo });
  let stopped = false;
  process.once('SIGINT', () => { stopped = true; });
  process.once('SIGTERM', () => { stopped = true; });
  try {
    do {
      try {
        const processed = await processScoreAudio(db,pdf => convertScore(pdf,{ audiveris,musescore }));
        if (!processed && !once && !stopped) await pause(5000);
      } catch (error) {
        if (once) throw error;
        console.error('No se pudo actualizar la cola de conversiones. Se volverá a intentar.');
        if (!stopped) await pause(10000);
      }
    } while (!once && !stopped);
  } finally {
    await db.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
