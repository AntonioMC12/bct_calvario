import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createGoogleSession, useGoogleRedirect } from '../src/google.js';

const storage = () => {
  const values = new Map();
  return { getItem:key => values.get(key) ?? null,setItem:(key,value) => values.set(key,value),removeItem:key => values.delete(key),clear:() => values.clear() };
};

test('la sesión alojada sobrevive al cierre y conserva la revocación pendiente sin conexión',async () => {
  const previous = { localStorage:globalThis.localStorage,sessionStorage:globalThis.sessionStorage,fetch:globalThis.fetch };
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  let header;
  globalThis.fetch = async (url,options) => { header = options.headers.get('X-Calvario-Session'); return new Response('{}'); };
  const source = (await readFile(new URL('../src/connection.js',import.meta.url),'utf8'))
    .replace("import { apiBase } from './runtime.js';","const apiBase = 'https://api.example.invalid/api';")
    .replace("new URL('../',import.meta.url).pathname","'/bct_calvario/'");
  let counter=0;
  const open = () => import('data:text/javascript;base64,' + Buffer.from(source + '\n//' + counter++).toString('base64'));
  const key='calvario:session:/bct_calvario/';
  const token='a'.repeat(64);
  try {
    sessionStorage.setItem(key,token);
    let connection=await open();
    assert.equal(localStorage.getItem(key),token);
    sessionStorage.clear();
    connection=await open();
    await connection.backend('/session');
    assert.equal(header,token);
    connection.suspendSession();
    connection=await open();
    await connection.backend('/session');
    assert.equal(header,null);
    await connection.backend('/logout',{ method:'POST' });
    assert.equal(header,token);
    connection.captureSession('/logout',{});
    assert.equal(localStorage.getItem(key + ':logout'),null);
    const result={ sessionToken:token };
    connection.captureSession('/auth/google',result);
    assert.equal(result.sessionToken,undefined);
    connection=await open();
    await connection.backend('/dashboard');
    assert.equal(header,token);
    connection.clearSession();
    connection=await open();
    await connection.backend('/session');
    assert.equal(header,null);
  } finally { Object.assign(globalThis,previous); }
});

test('Google reutiliza la sesión habitual, permite elegir cuenta y recupera la redirección una sola vez',async () => {
  const environment={ storage:storage(),location:{ host:'calvario.example' },navigator:{ userAgent:'iPhone' } };
  const config={ authDomain:'calvario.example' };
  const calls=[];
  let failure;
  const result={ user:{ getIdToken:async () => 'verified-token' } };
  const sdk={
    GoogleAuthProvider:class { setCustomParameters(params) { this.params=params; } },
    signInWithPopup:async (auth,provider) => { calls.push(['popup',provider.params]); if(failure) throw failure; return result; },
    signInWithRedirect:async (auth,provider) => { calls.push(['redirect',provider.params]); },
    getRedirectResult:async () => { calls.push(['resume']); return result; },
    signOut:async () => { calls.push(['signout']); },
  };
  const client=createGoogleSession({},sdk,config,environment);
  assert.equal(await client.authorize(false,false),'verified-token');
  assert.deepEqual(calls.shift(),['popup',undefined]);
  assert.deepEqual(calls.shift(),['signout']);
  await client.authorize(true,false);
  assert.deepEqual(calls.shift(),['popup',{ prompt:'select_account' }]);
  calls.length=0;
  assert.equal(await client.authorize(false,true),null);
  assert.deepEqual(calls,[['redirect',undefined]]);
  assert.equal(await client.resume(),'verified-token');
  assert.equal(await client.resume(),null);
  assert.deepEqual(calls,[['redirect',undefined],['resume'],['signout']]);
  failure={ code:'auth/popup-blocked' };
  await assert.rejects(client.authorize(false,false),/ventanas emergentes/);
  assert.equal(useGoogleRedirect(config,environment.location,{ userAgent:'Desktop',platform:'MacIntel',maxTouchPoints:5 }),true);
  assert.equal(useGoogleRedirect(config,environment.location,{ userAgent:'Desktop' }),false);
  assert.equal(useGoogleRedirect({ authDomain:'other.firebaseapp.com' },environment.location,environment.navigator),false);
});
