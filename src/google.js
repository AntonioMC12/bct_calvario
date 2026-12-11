import { bindForm, button, errorRegion, field, header } from './ui.js';
import { musicalFields, bindMusicalFields } from './part-options.js';

const sdk = 'https://www.gstatic.com/firebasejs/13.4.0/';
const redirectKey = 'calvario:google-redirect:' + new URL('../',import.meta.url).pathname;
let client;

export function useGoogleRedirect(config, location, navigator) {
  const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  // Safari blocks cross-site storage used by Firebase's redirect helper.
  return mobile && config.authDomain === location.host;
}

export function googleError(error) {
  if (['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(error.code)) return new Error('Has cancelado el inicio de sesión con Google.');
  if (error.code === 'auth/popup-blocked') return new Error('Permite las ventanas emergentes para continuar con Google.');
  if (error.code === 'auth/unauthorized-domain') return new Error('Este dominio aún no está autorizado en Firebase.');
  if (['auth/web-storage-unsupported','auth/operation-not-supported-in-this-environment'].includes(error.code)) return new Error('Abre Calvario en Safari o Chrome y permite guardar los datos del sitio.');
  return new Error('No se pudo completar el acceso con Google. Vuelve a intentarlo.');
}

function googleClient(config) {
  client ??= Promise.all([import(sdk + 'firebase-app.js'),import(sdk + 'firebase-auth.js')]).then(async ([app,module]) => {
    const firebase = app.getApps().find(item => item.name === 'calvario') ?? app.initializeApp(config,'calvario');
    const auth = module.initializeAuth(firebase,{
      persistence:module.browserSessionPersistence,popupRedirectResolver:module.browserPopupRedirectResolver,
    });
    await auth.authStateReady();
    return createGoogleSession(auth,module,config);
  });
  return client;
}

export function createGoogleSession(auth,module,config,environment = {
  storage:sessionStorage,location:window.location,navigator,
}) {
  return {
    async resume() {
      const pending = environment.storage.getItem(redirectKey);
      if (!pending) return null;
      environment.storage.removeItem(redirectKey);
      try {
        if (Date.now() - Number(pending) > 10 * 60000) throw new Error('expired');
        const result = await module.getRedirectResult(auth);
        if (!result) throw new Error('missing');
        return await result.user.getIdToken();
      } catch (error) { throw googleError(error); }
      finally { await module.signOut(auth).catch(() => {}); }
    },
    async authorize(chooseAccount,allowRedirect) {
      const provider = new module.GoogleAuthProvider();
      if (chooseAccount) provider.setCustomParameters({ prompt:'select_account' });
      try {
        if (allowRedirect && useGoogleRedirect(config,environment.location,environment.navigator)) {
          environment.storage.setItem(redirectKey,String(Date.now()));
          await module.signInWithRedirect(auth,provider);
          return null;
        }
        const result = await module.signInWithPopup(auth,provider);
        return await result.user.getIdToken();
      } catch (error) {
        environment.storage.removeItem(redirectKey);
        throw googleError(error);
      } finally {
        if (!environment.storage.getItem(redirectKey)) await module.signOut(auth).catch(() => {});
      }
    },
  };
}

export function googleButton(label) {
  return '<button class="button google-button" type="submit" disabled>' +
    '<img src="./public/google-g.png" width="18" height="18" alt="">' + label + '</button>';
}

export function bindGoogle(form,config,useToken,{ login = false } = {}) {
  const controls = form.querySelectorAll('button[type="submit"]');
  const feedback = form.querySelector('.form-error');
  const showError = error => {
    if (!form.isConnected) return;
    feedback.textContent = error.message;
    feedback.hidden = false;
  };
  googleClient(config).then(async client => {
    if (!form.isConnected) return;
    // Linking requires the Calvario password; keep it in memory and use a popup.
    if (login) {
      try {
        const token = await client.resume();
        if (token && form.isConnected) { await useToken(token,{}); return; }
      } catch (error) { showError(error); }
    }
    if (!form.isConnected) return;
    controls.forEach(control => { control.disabled = false; });
    bindForm(form,async (input,form,trigger) => {
      controls.forEach(control => { control.disabled = true; });
      try {
        const token = await client.authorize(!login || trigger?.dataset.chooseAccount === 'true',login);
        if (token && form.isConnected) await useToken(token,input);
      } finally { controls.forEach(control => { control.disabled = false; }); }
    });
  }).catch(() => showError(new Error('No se pudo cargar el acceso con Google.')));
}

export function googleRegistration(container, ctx, idToken) {
  container.innerHTML = header('Solicitar acceso con Google','Indica cómo participas en la banda.') +
    '<form class="stack cinematic-form google-registration">' +
    field('name','Nombre y apellidos','required autocomplete="name" maxlength="120"') +
    '<div class="field-grid access-parts">' + musicalFields(ctx.state.catalogValues) + '</div>' +
    errorRegion + '<div class="actions">' + button('Enviar solicitud') +
    button('Volver al acceso','secondary','type="button" id="cancel-google"') + '</div></form>';
  bindMusicalFields(container.querySelector('form'),ctx.state.catalogValues);
  container.querySelector('h1').focus();
  container.querySelector('#cancel-google').addEventListener('click',ctx.bootstrap);
  bindForm(container.querySelector('form'), async input => {
    await ctx.api('/auth/google','POST',{ ...input, idToken, mode:'register' });
    history.replaceState(null,'','#/inicio');
    await ctx.bootstrap();
  });
}
