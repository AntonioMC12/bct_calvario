import { button } from './ui.js';

const appleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const mobileDevice = appleMobile || navigator.userAgentData?.mobile === true ||
  /Android|Mobi/i.test(navigator.userAgent);
export const installedApp = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const dialog = document.querySelector('#install-guide');
const seenKey = 'calvario:install-guide:' + new URL('../',import.meta.url).pathname;
let seen = false;
let installPrompt;

dialog.addEventListener('close', () => dialog.querySelector('video')?.pause());

window.addEventListener('beforeinstallprompt', event => {
  if (!mobileDevice || appleMobile || installedApp()) return;
  event.preventDefault();
  installPrompt = event;
  const install = dialog.querySelector('[data-install]');
  if (install) install.hidden = false;
});

window.addEventListener('appinstalled', () => {
  if (!mobileDevice) return;
  installPrompt = undefined;
  dialog.close();
});

export function updateInstallGuide(onHome, showApple = onHome) {
  if (!(appleMobile ? showApple : onHome) || installedApp()) {
    dialog.close();
    return;
  }
  if (!mobileDevice || seen) return;
  try {
    if (sessionStorage.getItem(seenKey)) return;
    sessionStorage.setItem(seenKey,'1');
  } catch {
    // La guía sigue disponible si el navegador restringe el almacenamiento.
  }
  seen = true;

  const steps = appleMobile
    ? '<li>Abre Calvario en Safari. Toca <strong>Compartir</strong> en la barra o en el menú de la página.</li>' +
      '<li>Si hace falta, toca <strong>Ver más</strong>. Elige <strong>Añadir a pantalla de inicio</strong>.</li>' +
      '<li>Activa <strong>Abrir como app web</strong> si aparece y toca <strong>Añadir</strong>.</li>'
    : '<li>Abre el menú del navegador <strong>(⋮)</strong>.</li>' +
      '<li>Elige <strong>Añadir a pantalla de inicio</strong> o <strong>Instalar aplicación</strong> y confirma la instalación.</li>';
  const video = appleMobile ? '<video class="install-video" controls playsinline preload="none" ' +
    'aria-label="Vídeo con los pasos para añadir Calvario a la pantalla de inicio" ' +
    'poster="./public/instalar-calvario-ios.jpg" src="./public/instalar-calvario-ios.mp4"></video>' : '';
  const heading = appleMobile ? '<header class="install-video-heading"><h2 id="install-guide-title">Añade Calvario a tu pantalla de inicio</h2>' +
    button('Cerrar','quiet','autofocus') + '</header>' : '<h2 id="install-guide-title">Instala Calvario</h2>';
  dialog.innerHTML = '<form method="dialog">' + heading + video +
    '<ol>' + steps + '</ol>' +
    '<p class="muted">Abre Calvario desde su icono. En Inicio podrás activar las notificaciones cuando estén disponibles.</p>' +
    (appleMobile ? '' : '<div class="actions">' + button('Ahora no','secondary') +
      button('Instalar','primary','type="button" data-install' + (installPrompt ? '' : ' hidden')) + '</div>') +
    '</form>';
  dialog.querySelector('[data-install]')?.addEventListener('click', async event => {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = undefined;
    event.currentTarget.hidden = true;
    try {
      const result = await prompt.prompt();
      const { outcome } = result ?? await prompt.userChoice;
      if (outcome === 'accepted') dialog.close();
    } catch {
      // Si falla el diálogo del navegador, quedan visibles los pasos manuales.
    }
  });
  dialog.showModal();
}
