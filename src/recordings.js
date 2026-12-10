import { backend } from './connection.js';
import { button, esc, icon } from './ui.js';

let active;

export function stopRecording() {
  active?.();
  active = undefined;
}

window.addEventListener('calvario:private-cleared',stopRecording);

export function audioPlayer(path, title, { label = 'Reproducir audio', practice = false } = {}) {
  return '<div class="recording-player" data-recording="' + esc(path) + '">' +
    button(label,'secondary','type="button"') +
    '<p class="muted" role="status" hidden></p><audio controls preload="none" hidden aria-label="' +
    esc(title) + '"></audio>' + (practice ? '<label class="practice-speed" hidden>Velocidad' +
      '<select aria-label="Velocidad"><option value="0.5">0,5×</option><option value="0.75">0,75×</option><option value="1" selected>1×</option>' +
      '<option value="1.25">1,25×</option></select></label>' : '') + '</div>';
}

export function recordingControls(work, offline = false) {
  const audio = work.audio_name ? (offline ? '<p class="muted">Conéctate para escuchar el audio.</p>' :
    audioPlayer('/works/' + encodeURIComponent(work.id) + '/recording','Audio de ' + work.title)) : '';
  const youtube = work.youtube ? '<a class="button secondary" href="' + esc(work.youtube) +
    '" target="_blank" rel="noopener noreferrer">' + icon('play') + 'Ver en YouTube</a>' : '';
  return audio || youtube ? '<div class="recording-actions">' + audio + youtube + '</div>' : '';
}

export function bindRecordings(content,ctx) {
  for (const player of content.querySelectorAll('[data-recording]')) {
    const sound = player.querySelector('audio');
    const control = player.querySelector('button');
    const status = player.querySelector('[role="status"]');
    const speed = player.querySelector('select');
    if (speed) speed.onchange = () => { sound.playbackRate = Number(speed.value); };
    control.onclick = async () => {
      if (control.disabled) return;
      stopRecording();
      const request = new AbortController();
      let url;
      active = () => {
        request.abort();
        sound.pause();
        sound.removeAttribute('src');
        sound.load();
        if (url) URL.revokeObjectURL(url);
        sound.hidden = status.hidden = true;
        if (speed) speed.closest('label').hidden = true;
        control.hidden = control.disabled = false;
      };
      control.disabled = true;
      status.textContent = 'Cargando audio…';
      status.hidden = false;
      const account = ctx.state.member.id;
      try {
        const response = await backend(player.dataset.recording,{
          headers:{ 'X-Calvario-Account':account }, signal:AbortSignal.any([request.signal,AbortSignal.timeout(60000)]),
        });
        if (!response.ok || !response.headers.get('content-type')?.startsWith('audio/')) {
          const error = new Error('No se ha podido cargar el audio.');
          error.status = response.status;
          error.code = (await response.json().catch(() => ({}))).code;
          throw error;
        }
        const blob = await response.blob();
        if (request.signal.aborted || !player.isConnected || ctx.state.member?.id !== account) return;
        url = URL.createObjectURL(blob);
        sound.src = url;
        sound.hidden = false;
        if (speed) {
          speed.closest('label').hidden = false;
          sound.playbackRate = Number(speed.value);
        }
        if (document.activeElement === control) sound.focus();
        status.hidden = control.hidden = true;
        await sound.play().catch(() => {});
      } catch (error) {
        if (request.signal.aborted) return;
        ctx.networkFailure(error);
        status.textContent = 'No se ha podido cargar el audio. Vuelve a intentarlo.';
        control.disabled = false;
      }
    };
    sound.onerror = () => {
      if (!sound.hasAttribute('src')) return;
      stopRecording();
      status.textContent = 'El navegador no ha podido reproducir esta grabación.';
      status.hidden = false;
    };
  }
}

export function encodeRecording(file) {
  if (file.size > 12 * 1024 ** 2) throw new Error('Selecciona un audio de hasta 12 MB.');
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.onerror = () => reject(new Error('No se ha podido leer el audio.'));
    reader.readAsDataURL(file);
  });
}
