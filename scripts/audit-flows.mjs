import assert from 'node:assert/strict';
import { samplePdf } from './sample-pdf.mjs';
import { readFile } from 'node:fs/promises';

const nav = (page,key) => page.click('nav a[href="#/' + key + '"]');
async function login(page,name,password) {
  await page.fill('input[type=email]',name + '@demo.invalid');
  await page.fill('input[type=password]',password);
  await page.click('.access-submit');
  await page.waitForSelector('.rail');
}
async function reconnect(page) {
  await page.context().setOffline(true);
  await page.waitForSelector('#reconnect');
  await page.context().setOffline(false);
  await page.waitForSelector('#reconnect',{ state:'detached' });
}
async function eventFromHome(page) {
  await nav(page,'inicio');
  await page.click('.home-view a[href^="#/calendario/"]');
  await page.waitForSelector('.event-view');
}
async function draft(page) {
  await nav(page,'calendario');
  await page.click('a[href="#/calendario/nuevo"]');
  await page.fill('[name=starts]','2030-01-15T19:00');
  await page.selectOption('#audience-mode','selected');
  await page.getByText('Miembros individuales',{ exact:true }).click();
  const person = page.locator('[data-audience=members]').first();
  await person.check();
  await page.locator('summary:has([data-repertoire-count])').click();
  await page.check('[data-event-work]');
  await page.fill('input[name=title]','Ensayo en preparación');
  await reconnect(page);
  assert.equal(await page.inputValue('[name=starts]'),'2030-01-15T19:00');
  assert.equal(await page.inputValue('input[name=title]'),'Ensayo en preparación');
  assert.ok(await person.isChecked() && await page.isChecked('[data-event-work]'));
  assert.ok(await page.locator('input[name=title]:focus').count());
}
async function attachment(page) {
  await eventFromHome(page);
  await page.click('a[href$="/editar"]');
  await page.fill('input[name=title]','Texto pendiente');
  const file = { name:'prueba.pdf', mimeType:'application/pdf', buffer:Buffer.from(samplePdf('Adjunto')) };
  for (const duplicate of [false,true]) {
    await page.setInputFiles('#attachment input',file);
    await page.click('#attachment button');
    await page.waitForSelector(duplicate ? '#attachment .form-error:visible' : '#event-documents a');
    assert.equal(await page.inputValue('input[name=title]'),'Texto pendiente');
    assert.equal(await page.locator('#event-documents a').count(),1);
  }
  await eventFromHome(page);
  assert.equal(await page.innerText('.event-view h1'),'Ensayo general');
  await page.click('a[href$="/formacion"]');
  await page.selectOption('#formation-person',{ index:0 });
  await page.click('#assign button.primary');
  await page.waitForSelector('#discard-formation');
  await reconnect(page);
  assert.ok(await page.isVisible('#discard-formation'));
}
async function presence(a,b,snapshot) {
  const row = p => p.locator('.roll-person').filter({ hasText:'Antonio' });
  for (const page of [a,b]) {
    await nav(page,'perfil');
    await page.click('a[href="#/gestion/presencia"]');
    await page.locator('a[href$="/pasar-lista"]').first().click();
    await row(page).waitFor();
  }
  await row(a).locator('[value=present]').check();
  await reconnect(a);
  assert.ok(await row(a).locator('[value=present]').isChecked());
  await a.click('.roll-save button');
  await a.waitForSelector('.event-view');
  await row(b).locator('[value=absent]').check();
  await b.click('.roll-save button');
  await b.waitForSelector('dialog[open]');
  assert.match(await b.innerText('dialog[open]'),/Revisar presencia/);
  await snapshot(b,'presencia');
  await b.click('dialog button[value=no]');
  await b.waitForSelector('.roll-save .form-error');
  assert.ok(await row(b).locator('[value=present]').isChecked());
  assert.match(await b.innerText('#roll-changes'),/^0 /);
}
export async function auditFlows(browser,directory,origin,password) {
  const errors = [];
  const open = async (width,height,name) => {
    const context = await browser.newContext({ viewport:{ width,height },locale:'es-ES' });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror',error => errors.push(error.message));
    await page.goto(origin);
    await login(page,name,password);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    return page;
  };
  const snapshot = async (page,name) => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().filter(animation => animation.effect.getTiming().iterations === 1)
        .map(animation => animation.finished.catch(() => {})));
    });
    await page.screenshot({path:directory + '/' + name + '.png',animations:'disabled'});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),name);
  };
  const a = await open(1440,900,'direccion');
  const b = await open(390,844,'administracion');
  for (const [width,height] of [[1440,900],[768,1024],[390,844],[320,568]]) {
    await a.setViewportSize({width,height});
    await draft(a);
    await a.evaluate(() => window.scrollTo(0,0));
    await snapshot(a,width + '-borrador');
  }
  await attachment(a);
  await nav(a,'perfil');
  await a.click('a[href="#/gestion/asistencia"]');
  await a.fill('input[name=from]',new Date(Date.now() - 10 * 86400000).toISOString().slice(0,10));
  await a.click('.report-filter button');
  await a.getByText(/Sin datos de lista/).first().waitFor();
  await a.getByText(/Sin datos de lista/).first().scrollIntoViewIfNeeded();
  await snapshot(a,'informe');
  const download = a.waitForEvent('download');
  await a.click('#report-csv');
  assert.match(await readFile(await (await download).path(),'utf8'),/Sin datos de lista/);
  await nav(a,'perfil');
  await a.click('a[href="#/gestion/solicitudes"]');
  await a.getByText('1 pendiente de revisión',{exact:true}).waitFor();
  await presence(a,b,snapshot);
  await nav(a,'repertorio');
  await a.fill('input[name=query]','búsqueda de Dirección');
  await nav(a,'perfil');
  await a.click('#signout');
  await login(a,'musico',password);
  await nav(a,'repertorio');
  assert.equal(await a.inputValue('input[name=query]'),'');
  await snapshot(a,'filtros');
  for (const width of [320,390,768,1440]) {
    await a.emulateMedia({ colorScheme:width === 768 ? 'dark' : 'light' });
    await a.setViewportSize({width,height:900});
    await a.locator('[data-view]').focus();
    await a.keyboard.press('Tab');
    assert.ok(await a.locator('[data-download]:focus-visible').count());
    const sizes = await a.locator('.score-primary-actions button').evaluateAll(nodes =>
      nodes.map(node => [node.offsetWidth,node.offsetHeight]));
    assert.equal(sizes.length,3);
    assert.ok(sizes.every(([w,h]) => w >= 44 && h >= 44));
    await snapshot(a,width + '-atril');
  }
  await a.setViewportSize({width:320,height:568});
  await conflict(a,b,snapshot);
  await unavailableChanges(a);
  await offlineUpdate(a,origin,snapshot);
  await nav(a,'perfil');
  await a.click('#signout');
  await a.click('a[href="#/solicitud"]');
  assert.ok(await a.evaluate(async () => !(await caches.keys()).some(key => key.startsWith('calvario-pdf-')) &&
    !Object.keys(localStorage).some(key => key.startsWith('calvario:v1:'))));
  await a.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  const submit = a.locator('.access-submit');
  await a.locator('#auth-name').focus();
  for (let i = 0; i < 10 && !await a.locator('.access-submit:focus').count(); i++) await a.keyboard.press('Tab');
  assert.ok(await a.locator('.access-submit:focus').count());
  await submit.scrollIntoViewIfNeeded();
  await submit.click({ trial:true });
  const rect = await submit.boundingBox();
  assert.ok(rect.y >= 0 && rect.y + rect.height <= 568);
  await snapshot(a,'texto200');
  await a.context().close();
  await b.context().close();
  assert.deepEqual(errors,[]);
  console.log('B01–08 correctas');
}

async function conflict(musician,manager,snapshot) {
  await nav(musician,'inicio');
  await musician.context().setOffline(true);
  await musician.click('.quick-attendance button[value=yes]');
  await musician.getByText(/1 cambio local/).first().waitFor();
  await eventFromHome(manager);
  await manager.click('a[href$="/corregir"]');
  await manager.selectOption('select[name=person]',{label:'Antonio Muñoz'});
  await manager.selectOption('select[name=value]','no');
  await manager.click('#view form button');
  await manager.click('dialog button[value=yes]');
  await manager.waitForSelector('.event-view');
  await musician.context().setOffline(false);
  await musician.waitForSelector('#connection a');
  await musician.waitForSelector('#connection a:focus');
  assert.equal(await musician.locator('#reconnect').count(),0);
  await snapshot(musician,'conflicto');
  await musician.click('#connection a');
  await musician.waitForSelector('#discard');
  assert.match(await musician.innerText('.queue'),/Respuesta registrada: No asistiré/);
  await musician.locator('#discard').scrollIntoViewIfNeeded();
  await snapshot(musician,'comparacion');
  await musician.click('#discard');
  await musician.waitForSelector('.connection',{state:'detached'});
}

async function unavailableChanges(page) {
  // Simular dos respuestas antiguas cuyos eventos ya no son visibles para la cuenta.
  await page.evaluate(() => {
    const account = JSON.parse(localStorage.getItem('calvario:v1:account'));
    const changes = Object.fromEntries(['yes','no'].map(value => [crypto.randomUUID(),{
      value,version:0,key:crypto.randomUUID(),reason:'',
    }]));
    localStorage.setItem('calvario:v1:' + account + ':queue',JSON.stringify(changes));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByText('2 cambios locales',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-withdraw]').count(),2);
  for (let count = 2; count > 0; count--) {
    await page.locator('[data-withdraw]').first().click();
    await page.click('dialog button[value=yes]');
    await page.waitForFunction(n => document.querySelectorAll('[data-withdraw]').length === n,count - 1);
  }
  assert.equal(await page.locator('.connection').count(),0);
}

async function offlineUpdate(page,origin,snapshot) {
  const context = page.context();
  const second = await context.newPage();
  await second.goto(origin);
  await second.waitForSelector('.rail');
  await nav(page,'repertorio');
  await page.click('[data-save]');
  await page.waitForSelector('[data-save]',{state:'detached'});
  const metrics = await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.startsWith('calvario-shell-'));
    const cache = await caches.open(name);
    const requests = await cache.keys();
    let bytes = 0;
    for (const request of requests) bytes += (await (await cache.match(request)).blob()).size;
    return { urls:requests.map(request => request.url),bytes };
  });
  assert.ok(metrics.urls.length > 0);
  const clean = await context.browser().newPage({ serviceWorkers:'block' });
  await clean.goto(origin + '/manifest.webmanifest');
  const transferred = await clean.evaluate(async urls => {
    performance.clearResourceTimings();
    await Promise.all(urls.map(async url => {
      const response = await fetch(url,{ cache:'no-store' });
      if (!response.ok) throw new Error('Recurso no disponible ' + url);
      await response.arrayBuffer();
    }));
    return performance.getEntriesByType('resource').filter(entry => urls.includes(entry.name))
      .reduce((sum,entry) => sum + entry.transferSize,0);
  },metrics.urls);
  await clean.close();
  assert.ok(transferred > 0);
  console.log('Recursos',metrics.urls.length,'bytes en caché',metrics.bytes,'transferidos localmente',transferred);
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.click('[data-view]');
  await page.waitForSelector('canvas[aria-label^="Página"]');
  await page.waitForSelector('[data-page]:text("1 / 1")');
  await snapshot(page,'pdf-offline');
  await page.click('[data-close]');
  await nav(page,'inicio');
  await page.click('[data-change-intention]');
  await page.click('.quick-attendance button[value=yes]');
  await page.getByText(/1 cambio local/).first().waitFor();
  // La red está disponible para actualizar la interfaz, pero la API sigue sin responder.
  await context.route('**/api/**',route => route.abort());
  await context.setOffline(false);
  await page.evaluate(async () => {
    await caches.open('calvario-shell-/:anterior');
    await navigator.serviceWorker.register('./sw.js?prueba=actualizacion');
  });
  for (const tab of [page,second]) {
    await tab.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.includes('prueba=actualizacion'));
  }
  await page.waitForFunction(async () => !(await caches.keys()).includes('calvario-shell-/:anterior'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByText(/1 cambio local/).first().waitFor();
  await nav(page,'repertorio');
  await page.waitForSelector('[data-view]');
  await nav(page,'inicio');
  await context.unroute('**/api/**');
  await page.click('#reconnect');
  await page.waitForSelector('.connection',{state:'detached'});
  await second.reload();
  await second.getByText('Asistiré',{exact:true}).first().waitFor();
  await second.close();
  console.log('Actualización, PDF y cola con dos pestañas correctos');
}
