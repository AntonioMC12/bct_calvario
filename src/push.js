import { back, bindForm, button, empty, errorRegion, header } from './ui.js';

const root = new URL('../',import.meta.url);
const cacheName = 'calvario-device-push' + (root.pathname === '/' ? '' : root.pathname);
const bindingPath = new URL('_calvario-push-binding',root).href;

async function setBinding(binding) {
  const cache = await caches.open(cacheName);
  await cache.put(bindingPath,new Response(binding));
}

async function currentBinding() {
  return (await (await caches.open(cacheName)).match(bindingPath))?.text();
}

export async function clearPush() {
  if (!globalThis.caches) return;
  const exists = await caches.delete(cacheName);
  if (!exists || !navigator.serviceWorker) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  await subscription?.unsubscribe();
  for (const notification of await registration?.getNotifications() ?? []) notification.close();
}

function publicKeyBytes(value) {
  const base64 = value.replaceAll('-','+').replaceAll('_','/');
  return Uint8Array.from(atob(base64),character => character.charCodeAt(0));
}

export function pushSettings(container,ctx) {
  container.innerHTML = back('Perfil','#/perfil') + header('Notificaciones');
  return pushControls(container,ctx,false);
}

export function offerPush(container,ctx) {
  return pushControls(container,ctx,true);
}

async function pushControls(container,ctx,onHome) {
  const unavailable = message => {
    if (!onHome) container.insertAdjacentHTML('beforeend',empty(message));
  };
  if (!ctx.state.pushEnabled || ctx.state.offline) {
    unavailable(ctx.state.offline ? 'Conéctate para cambiar las notificaciones.' :
      'Los avisos push aún no están disponibles en esta instalación. Puedes consultarlos en Avisos.');
    return;
  }
  if (!('Notification' in globalThis) || !('PushManager' in globalThis) || !navigator.serviceWorker) {
    unavailable('Este navegador no permite avisos push en esta vista. En iPhone y iPad, añade Calvario a la pantalla de inicio.');
    return;
  }
  const account = ctx.state.member.id;
  const registration = onHome ? await navigator.serviceWorker.ready : await navigator.serviceWorker.getRegistration();
  if (!registration?.active?.scriptURL || !registration.pushManager) {
    unavailable('Vuelve a abrir Calvario cuando termine de instalarse.');
    return;
  }
  if (!container.isConnected || ctx.state.member?.id !== account) return;
  let subscription = await registration.pushManager.getSubscription();
  let binding = await currentBinding();
  const config = await ctx.api('/push');
  if (!container.isConnected || ctx.state.member?.id !== account) return;
  const matched = config.bindings.includes(binding);
  const enabled = Boolean(matched && subscription && Notification.permission === 'granted');
  const denied = Notification.permission === 'denied';
  if (onHome && (enabled || denied || ctx.state.offline)) return;

  container.insertAdjacentHTML('beforeend','<form class="card stack">' +
    (onHome ? '<h2>Notificaciones</h2><p class="muted">Recibe los avisos de la banda en este dispositivo.</p>' :
      '<p>' + (enabled ? 'Recibes avisos en este dispositivo.' : 'La bandeja de Avisos está siempre disponible.') + '</p>') +
    (denied ? '<p class="muted">Las notificaciones están bloqueadas. Puedes permitirlas en los ajustes del navegador o del dispositivo.</p>' : '') +
    errorRegion + (enabled ? button('Desactivar en este dispositivo','secondary') :
      denied ? '' : button(onHome ? 'Activar notificaciones' : 'Activar en este dispositivo')) + '</form>');
  if (onHome) container.hidden = false;
  if (denied && !enabled) return;
  bindForm(container.querySelector('form'),async () => {
    if (enabled) {
      await caches.delete(cacheName);
      try {
        await ctx.api('/push','DELETE',{ endpoint:subscription.endpoint });
      } finally {
        await subscription.unsubscribe();
        for (const notification of await registration.getNotifications()) notification.close();
      }
      ctx.toast('Avisos push desactivados en este dispositivo.');
    } else {
      if (ctx.state.offline) throw new Error('Conéctate para activar las notificaciones.');
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') {
        if (onHome) throw new Error(permission === 'denied'
          ? 'Puedes permitir las notificaciones en los ajustes del navegador o del dispositivo.'
          : 'Toca Permitir cuando el dispositivo solicite el permiso.');
        if (container.isConnected) await pushSettings(container,ctx);
        return;
      }
      if (ctx.state.member?.id !== account) throw new Error('Tu sesión ha cambiado.');
      if (subscription && binding && !matched) {
        await subscription.unsubscribe();
        subscription = null;
      }
      if (!subscription) subscription = await registration.pushManager.subscribe({
        userVisibleOnly:true, applicationServerKey:publicKeyBytes(config.publicKey),
      });
      try {
        const result = await ctx.api('/push','POST',subscription.toJSON());
        if (ctx.state.member?.id !== account) throw new Error('Tu sesión ha cambiado.');
        binding = result.id;
        await setBinding(binding);
        if (ctx.state.member?.id !== account) {
          await clearPush();
          throw new Error('Tu sesión ha cambiado.');
        }
      } catch (error) {
        await subscription.unsubscribe().catch(() => {});
        throw error;
      }
      ctx.toast('Avisos push activados en este dispositivo.');
    }
    if (!container.isConnected) return;
    if (onHome) container.hidden = true;
    else await pushSettings(container,ctx);
  });
}
