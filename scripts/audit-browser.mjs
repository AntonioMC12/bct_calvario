// Ejecutar con Playwright disponible en NODE_PATH y Chrome local. Solo usa una demo nueva.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { auditFlows } from './audit-flows.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

async function audit(browser, directory, origin, password) {
  const failures = [];
  const check = (condition, name) => { if (!condition) failures.push(name); };
  for (const [width,height] of [[1440,900],[768,1024],[390,844],[568,320],[320,480]]) {
    const viewport = { width,height };
    const page = await browser.newPage({ viewport, locale:'es-ES', serviceWorkers:'block' });
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => failures.push(error.message));
    const capture = async (target,name) => {
      await target.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations === 1)
          .map(a => a.finished.catch(() => {})));
      });
      await target.screenshot({ path:directory + '/' + width + '-' + name + '.png' });
      check(await target.evaluate(() => document.documentElement.scrollWidth <= innerWidth),width + ' ' + name);
    };
    await page.goto(origin);
    await page.locator('input[type=email]').fill('direccion@demo.invalid');
    await page.locator('input[type=password]').fill(password + 'x');
    await page.locator('.access-submit').click();
    const error = page.locator('.form-error:visible');
    await error.waitFor();
    await capture(page,'error');
    if (width === 568) {
      for (const reducedMotion of ['no-preference','reduce']) {
        await page.emulateMedia({ reducedMotion });
        const rect = await error.boundingBox();
        const panel = await page.locator('.access-panel').boundingBox();
        check(rect.x >= 0 && rect.x + rect.width <= panel.x && rect.y >= 0 && rect.y + rect.height <= height,
          'Error horizontal ' + reducedMotion);
      }
    }
    await page.locator('input[type=password]').fill(password);
    await page.locator('.access-submit').click();
    await page.locator('.rail').waitFor();
    await page.locator('nav a[href="#/perfil"]').click();
    await page.locator('a[href="#/gestion/miembros"]').click();
    await page.getByRole('heading',{ name:'Miembros',exact:true }).waitFor();
    await capture(page,'directorio');
    for (const w of [width,width >= 780 ? 779 : 780]) {
      await page.setViewportSize({ width:w,height });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const current = page.locator('.rail nav [aria-current="page"]');
      check(await current.count() === 1 && await current.first().isVisible() &&
        await current.first().getAttribute('href') === (w >= 780 ? '#/gestion' : '#/perfil'),width + ' → ' + w);
    }
    await page.close();

    const limited = await browser.newPage({ viewport, serviceWorkers:'block' });
    limited.on('pageerror', e => failures.push(e.message));
    await limited.addInitScript(() => {
      for (const key of ['localStorage','sessionStorage']) Object.defineProperty(window,key,{
        get() { throw new DOMException('Almacenamiento bloqueado','SecurityError'); },
      });
    });
    // Misma ruta local con URL absoluta para ejecutar el cliente de la edición alojada.
    await limited.route('**/src/runtime.js',route => route.fulfill({
      contentType:'text/javascript',body:'export const apiBase = ' + JSON.stringify(origin + '/api'),
    }));
    await limited.goto(origin);
    await limited.locator('#access-form').waitFor({ timeout:1500 }).catch(() => {});
    await capture(limited,'restringido');
    check(await limited.locator('.access-submit').isVisible(),width + ' acceso restringido');
    await limited.unroute('**/src/runtime.js');
    await limited.reload();
    limited.setDefaultTimeout(5000);
    await limited.locator('input[type=email]').fill('musico@demo.invalid');
    await limited.locator('input[type=password]').fill(password);
    await limited.locator('.access-submit').click();
    await limited.locator('nav a[href="#/perfil"]').click();
    await limited.locator('#signout').click();
    await limited.locator('#access-form').waitFor();
    await limited.close();
  }
  assert.deepEqual(failures,[]);
}

async function main() {
  const directory = 'tmp/audit/despues';
  mkdirSync(directory,{ recursive:true });
  const password = randomUUID();
  const port = '31829';
  const server = spawn(process.execPath,['scripts/demo.mjs'],{ env:{ ...process.env,PORT:port,
    CALVARIO_DEMO_DB:'tmp/audit/' + randomUUID() + '.sqlite',CALVARIO_DEMO_PASSWORD:password } });
  server.stderr.pipe(process.stderr);
  let browser;
  try {
    let output = '';
    while (!output.includes('http://localhost:' + port)) {
      const [data] = await once(server.stdout,'data',{ signal:AbortSignal.timeout(10000) });
      output += data;
    }
    browser = await chromium.launch({ channel:'chrome' });
    const origin = 'http://127.0.0.1:' + port;
    if (!process.argv.includes('--flows')) await audit(browser,directory,origin,password);
    await auditFlows(browser,directory,origin,password);
    console.log('Verificación visual correcta.');
  } finally {
    server.kill();
    await browser?.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
