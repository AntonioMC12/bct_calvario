import { apiBase } from './runtime.js';

export const hosted = apiBase !== '/api';
const key = 'calvario:session:' + new URL('../',import.meta.url).pathname;
const pendingKey = key + ':logout';
// El navegador puede denegar incluso la lectura de la propiedad de window.
const read = (storage,name) => { try { return globalThis[storage].getItem(name); } catch { return null; } };
const write = (storage,name,value) => {
  try {
    const target = globalThis[storage];
    if (value === null) target.removeItem(name);
    else target.setItem(name,value);
  } catch { /* La sesión sigue disponible en memoria. */ }
};
let session = hosted ? read('localStorage',key) || read('sessionStorage',key) : null;
if (hosted && session) {
  write('localStorage',key,session);
  write('sessionStorage',key,null);
}

export function suspendSession() {
  if (hosted && session) write('localStorage',pendingKey,session);
  clearSession();
}

export function clearSession() {
  session = null;
  if (hosted) write('localStorage',key,null);
  write('sessionStorage',key,null);
}

export function captureSession(path,result) {
  if (!hosted) return;
  if (path === '/logout') {
    write('localStorage',pendingKey,null);
    write('sessionStorage',pendingKey,null);
    clearSession();
  } else if (typeof result.sessionToken === 'string' && /^[a-f0-9]{64}$/.test(result.sessionToken)) {
    session = result.sessionToken;
    write('localStorage',key,session);
    delete result.sessionToken;
  }
}

export function backend(path, options = {}) {
  const headers = new Headers(options.headers);
  const token = path === '/logout' && hosted ? session || read('localStorage',pendingKey) || read('sessionStorage',pendingKey) : session;
  if (token) headers.set('X-Calvario-Session',token);
  return fetch(apiBase + path,{ cache:'no-store', ...options,headers,
    credentials:hosted ? 'omit' : 'same-origin' });
}

export async function openPrivateLink(anchor) {
  const path = anchor.getAttribute('href').slice(4);
  const pdf = /^\/files\/[\w-]+$/.test(path);
  const viewer = pdf ? window.open('about:blank','_blank') : null;
  if (viewer) viewer.opener = null;
  let url;
  try {
    const response = await backend(path,{ signal:AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error('No se pudo descargar el documento.');
    const filename = response.headers.get('content-disposition')?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    url = URL.createObjectURL(await response.blob());
    if (viewer) viewer.location.replace(url);
    else {
      const download = document.createElement('a');
      download.href = url;
      download.download = filename ? decodeURIComponent(filename) : (pdf ? 'partitura.pdf' : 'calvario.ics');
      download.click();
    }
    setTimeout(() => URL.revokeObjectURL(url),pdf ? 300000 : 60000);
  } catch (error) {
    viewer?.close();
    if (url) URL.revokeObjectURL(url);
    throw error;
  }
}
