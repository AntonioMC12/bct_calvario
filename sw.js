const app = new URL(self.registration.scope);
const cachePrefix = 'calvario-shell-' + app.pathname + ':';
const SHELL = cachePrefix + 'v80';
const pushCache = 'calvario-device-push' + (app.pathname === '/' ? '' : app.pathname);
const pushBinding = new URL('_calvario-push-binding',app).href;
const notificationCopy = new Map([
  ['event_created',['Nueva convocatoria','Consulta el evento y sus detalles en Calvario.']],
  ['event_rescheduled',['Cambio de horario','Consulta la nueva hora de la convocatoria.']],
  ['event_cancelled',['Evento cancelado','Consulta los detalles de la cancelación en Calvario.']],
  ['access_request',['Calvario · Nueva solicitud','Hay una solicitud de acceso para revisar.']],
  ['material_request',['Nueva solicitud de material','Hay una petición pendiente de revisar.']],
  ['poll',['Nueva encuesta','Abre Calvario para consultar la encuesta y votar.']],
]);

function notificationText({ kind, reminder }) {
  if (kind === 'event_reminder') {
    const title = reminder?.rehearsal ? 'Recordatorio de ensayo' : 'Recordatorio de evento';
    const minutes = reminder?.minutes;
    const body = typeof reminder?.title === 'string' && reminder.title && Number.isSafeInteger(minutes) && minutes > 0 ?
      '«' + reminder.title + '» empieza en ' + minutes + (minutes === 1 ? ' minuto.' : ' minutos.') :
      'Tu convocatoria empieza pronto. Consulta los detalles en Calvario.';
    return [title, body];
  }
  return notificationCopy.get(kind) ?? ['Nuevo aviso de la banda','Abre Calvario para leer el aviso.'];
}
const assets = ['/', '/manifest.webmanifest', '/public/escudo.png', '/public/escudo_calvario_vector.svg', '/public/icon-192.png', '/public/icon-512.png',
  '/public/inter.woff2', '/public/cinzel.woff2', '/public/plus-jakarta-sans.woff2', '/public/login-hero.jpg',
  '/src/main.js', '/src/ui.js', '/src/roles.js', '/src/time.js', '/src/storage.js', '/src/styles.css', '/src/theme.js', '/src/profile.js',
  '/src/events.js', '/src/repertoire.js', '/src/pdf-viewer.js', '/public/pdfjs/pdf.min.mjs', '/public/pdfjs/pdf.worker.min.mjs', '/public/pdfjs/wasm/jbig2.wasm', '/public/pdfjs/wasm/openjpeg.wasm', '/public/pdfjs/wasm/qcms_bg.wasm', '/public/pdfjs/wasm/openjpeg_nowasm_fallback.js', '/src/management.js', '/src/material.js', '/src/part-options.js', '/src/parts.js',
  '/src/access.js', '/src/report.js', '/src/recordings.js', '/src/itinerary.js', '/src/event-itinerary.js', '/src/notice-text.js', '/src/notice-ui.js',
  '/src/google.js', '/src/push.js', '/src/install.js', '/public/google-g.png', '/src/connection.js', '/src/runtime.js']
  .map(path => new URL(path.slice(1),app).href);
const fonts = ['FoxitDingbats.pfb','FoxitFixed.pfb','FoxitFixedBold.pfb','FoxitFixedBoldItalic.pfb','FoxitFixedItalic.pfb',
  'FoxitSerif.pfb','FoxitSerifBold.pfb','FoxitSerifBoldItalic.pfb','FoxitSerifItalic.pfb','FoxitSymbol.pfb',
  'LiberationSans-Bold.ttf','LiberationSans-BoldItalic.ttf','LiberationSans-Italic.ttf','LiberationSans-Regular.ttf'];
assets.push(...fonts.map(name => new URL('public/pdfjs/standard_fonts/' + name,app).href));
const assetPaths = new Set(assets);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await cache.addAll(assets.map(url => new Request(url,{ cache:'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key =>
    (key.startsWith(cachePrefix) || (app.pathname === '/' && key === 'calvario-shell-v4')) && key !== SHELL).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || !assetPaths.has(url.origin + url.pathname)) return;
  event.respondWith(fetch(event.request,{ cache:'no-cache' }).catch(async () => {
    const cache = await caches.open(SHELL);
    return (await cache.match(url.origin + url.pathname)) ?? Response.error();
  }));
});

self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload;
    try { payload = event.data?.json(); } catch { return; }
    if (!payload || !/^[0-9a-f-]{36}$/.test(payload.notice) || !/^[0-9a-f-]{36}$/.test(payload.binding)) return;
    const local = await (await caches.open(pushCache)).match(pushBinding);
    if (!local || await local.text() !== payload.binding) return;
    const [title, body] = notificationText(payload);
    await self.registration.showNotification(title,{
      body,
      icon:new URL('public/icon-192.png',app).href,
      tag:'calvario-' + payload.notice, data:{ notice:payload.notice, binding:payload.binding, kind:payload.kind },
    });
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const { notice, binding, kind } = event.notification.data ?? {};
    if (!/^[0-9a-f-]{36}$/.test(notice) || !/^[0-9a-f-]{36}$/.test(binding)) return;
    const local = await (await caches.open(pushCache)).match(pushBinding);
    if (!local || await local.text() !== binding) return;
    const target = new URL(kind === 'material_request' ? '#/gestion/material' : '#/avisos/' + notice,app).href;
    const windows = await self.clients.matchAll({ type:'window',includeUncontrolled:true });
    const window = windows.find(client => client.url.startsWith(app.href));
    if (window) {
      try {
        const page = await window.navigate(target);
        if (page) return page.focus();
      } catch {
        // Abre una ventana si la que existía ya no está disponible.
      }
    }
    return self.clients.openWindow(target);
  })());
});
