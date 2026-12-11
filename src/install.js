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

const appleSteps = [
  'Abre Calvario en Safari y toca el menú de la página.',
  'Toca <strong>Compartir</strong>.',
  'Si la opción no aparece, toca <strong>Ver más</strong>.',
  'Toca <strong>Añadir a pantalla de inicio</strong>.',
  'Activa <strong>Abrir como app web</strong> si aparece y toca <strong>Añadir</strong>. Después abre Calvario desde su icono.',
];

function appleGuide() {
  return '<header class="install-carousel-heading"><h2 id="install-guide-title">Añade Calvario a tu pantalla de inicio</h2>' +
    button('Cerrar','quiet','autofocus') + '</header>' +
    '<div class="install-carousel" tabindex="0" role="region" aria-label="Pasos para instalar Calvario">' +
    appleSteps.map((step,index) => '<figure class="install-slide" aria-label="Paso ' + (index + 1) + ' de ' + appleSteps.length + '">' +
      '<img src="./public/instalar-calvario-ios-' + (index + 1) + '.jpg" alt="" draggable="false"' +
      (index ? ' loading="lazy"' : '') + '><figcaption>' + step + '</figcaption></figure>').join('') + '</div>' +
    '<div class="install-carousel-controls">' + button('Anterior','secondary','type="button" data-prev-step disabled') +
    '<p role="status" aria-atomic="true" data-step>1 de ' + appleSteps.length + '</p>' +
    button('Siguiente','primary','type="button" data-next-step') + '</div>';
}

function bindAppleGuide() {
  const track = dialog.querySelector('.install-carousel');
  const prev = dialog.querySelector('[data-prev-step]');
  const next = dialog.querySelector('[data-next-step]');
  const status = dialog.querySelector('[data-step]');
  const last = appleSteps.length - 1;
  const position = () => Math.min(last,Math.max(0,Math.round(track.scrollLeft / track.clientWidth) || 0));
  const move = direction => {
    const target = Math.min(last,Math.max(0,position() + direction));
    track.scrollTo({ left:target * track.clientWidth });
  };
  track.addEventListener('scroll', () => {
    const index = position();
    const label = (index + 1) + ' de ' + appleSteps.length;
    if (status.textContent !== label) status.textContent = label;
    prev.disabled = index === 0;
    next.disabled = index === last;
  },{ passive:true });
  track.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  });
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
}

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

  if (appleMobile) {
    dialog.innerHTML = '<form method="dialog">' + appleGuide() + '</form>';
    bindAppleGuide();
    dialog.showModal();
    return;
  }
  const steps = '<li>Abre el menú del navegador <strong>(⋮)</strong>.</li>' +
      '<li>Elige <strong>Añadir a pantalla de inicio</strong> o <strong>Instalar aplicación</strong> y confirma la instalación.</li>';
  dialog.innerHTML = '<form method="dialog"><h2 id="install-guide-title">Instala Calvario</h2>' +
    '<ol>' + steps + '</ol>' +
    '<p class="muted">Abre Calvario desde su icono. En Inicio podrás activar las notificaciones cuando estén disponibles.</p>' +
    '<div class="actions">' + button('Ahora no','secondary') +
      button('Instalar','primary','type="button" data-install' + (installPrompt ? '' : ' hidden')) + '</div>' +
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
