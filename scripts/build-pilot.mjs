import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

const pages = new URL(process.env.CALVARIO_SITE_URL ?? 'https://antoniomc12.github.io/bct_calvario/');
const edge = new URL(process.env.CALVARIO_EDGE_URL ?? '');
if (pages.protocol !== 'https:' || pages.search || pages.hash || pages.username || pages.password ||
    !pages.pathname.endsWith('/') || !/^(?:\/[a-zA-Z0-9_-]+)*\/$/.test(pages.pathname)) {
  throw new Error('CALVARIO_SITE_URL debe ser la URL HTTPS de la app terminada en /.');
}
if (edge.protocol !== 'https:' || !/^[a-z0-9]{20}\.supabase\.co$/.test(edge.hostname) ||
    edge.pathname !== '/functions/v1/calvario-api' || edge.search || edge.hash || edge.port || edge.username || edge.password) {
  throw new Error('CALVARIO_EDGE_URL debe identificar la función calvario-api del proyecto Supabase.');
}
const target = resolve(process.argv[2] || 'dist/pilot');
await mkdir(dirname(target),{ recursive:true });
await mkdir(target);

const siteDir = join(target,'pages');
const projectDir = join(target,'edge');
const functionsDir = join(projectDir,'supabase','functions');
const functionDir = join(functionsDir,'calvario-api');
const shared = join(functionsDir,'_shared');
await Promise.all([
  mkdir(join(siteDir,'src'),{ recursive:true }),
  mkdir(join(siteDir,'public/pdfjs'),{ recursive:true }),
  mkdir(functionDir,{ recursive:true }),
  mkdir(join(shared,'server'),{ recursive:true }),
  mkdir(join(shared,'src'),{ recursive:true }),
]);
const src = ['access.js','connection.js','event-itinerary.js','events.js','google.js','install.js','itinerary.js','main.js','management.js','material.js','notice-text.js','notice-ui.js','part-options.js','parts.js','push.js',
  'repertoire.js','recordings.js','pdf-viewer.js','profile.js','report.js','roles.js','storage.js','styles.css','theme.js','time.js','ui.js'];
const assets = ['escudo.png','escudo_calvario_vector.svg','icon-192.png','icon-512.png','google-g.png','login-hero.jpg','inter.woff2','cinzel.woff2',
  'plus-jakarta-sans.woff2','inter-LICENSE.txt','cinzel-LICENSE.txt','plus-jakarta-sans-LICENSE.txt',
  ...[1,2,3,4,5].map(step => 'instalar-calvario-ios-' + step + '.jpg')];
const domain = ['account-mail','api','catalog-values','events','formations','google','http','material','members','music','notices','push','recordings',
  'profile','schema-version','security','store'];
const html = await readFile('index.html','utf8');
const pnoaOrigin = 'https://tms-pnoa-ma.idee.es';
const csp = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://www.gstatic.com https://apis.google.com; " +
  "style-src 'self'; img-src 'self' data: blob: " + pnoaOrigin + "; font-src 'self'; media-src blob:; object-src 'none'; base-uri 'none'; form-action 'self'; " +
  "frame-src https://www.google.com/maps https://*.firebaseapp.com https://apis.google.com https://accounts.google.com; " +
  "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.firebaseapp.com https://tiles.openfreemap.org " +
  pnoaOrigin + " " + edge.origin;
const postgresSql = await Promise.all([
  readFile('server/postgres/001-initial.sql','utf8'),
  readFile('server/postgres/002-roster-members.sql','utf8'),
  readFile('server/postgres/003-management-material-scores.sql','utf8'),
  readFile('server/postgres/004-event-roll-call.sql','utf8'),
  readFile('server/postgres/005-instrument-voices.sql','utf8'),
  readFile('server/postgres/006-material-requests.sql','utf8'),
  readFile('server/postgres/007-material-quantity.sql','utf8'),
  readFile('server/postgres/008-event-audiences-and-roles.sql','utf8'),
  readFile('server/postgres/009-band-roles.sql','utf8'),
  readFile('server/postgres/010-secondary-voice.sql','utf8'),
  readFile('server/postgres/011-recordings-and-event-repertoire.sql','utf8'),
  readFile('server/postgres/012-event-itineraries.sql','utf8'),
  readFile('server/postgres/013-notice-polls.sql','utf8'),
  readFile('server/postgres/014-score-audio.sql','utf8'),
  readFile('server/postgres/015-personal-profile.sql','utf8'),
  readFile('server/postgres/016-access-request-notices.sql','utf8'),
  readFile('server/postgres/017-catalog-references.sql','utf8'),
]);
const migration = sql => 'BEGIN;\nSELECT pg_advisory_xact_lock(741697124518);\n' + sql + '\nCOMMIT;\n';

await Promise.all([
  ...src.map(file => cp(join('src',file),join(siteDir,'src',file))),
  cp('src/visor-itinerario',join(siteDir,'src','visor-itinerario'),{ recursive:true }),
  ...['maplibre-gl.mjs','maplibre-gl-worker.mjs','maplibre-gl-shared.mjs','maplibre-gl.css'].map(file =>
    cp(join('node_modules','maplibre-gl','dist',file),join(siteDir,'public','maplibre',file))),
  cp('node_modules/maplibre-gl/LICENSE.txt',join(siteDir,'public','maplibre','LICENSE.txt')),
  cp('node_modules/pdfjs-dist/build/pdf.min.mjs',join(siteDir,'public/pdfjs/pdf.min.mjs')),
  cp('node_modules/pdfjs-dist/build/pdf.worker.min.mjs',join(siteDir,'public/pdfjs/pdf.worker.min.mjs')),
  cp('node_modules/pdfjs-dist/standard_fonts',join(siteDir,'public/pdfjs/standard_fonts'),{ recursive:true }),
  cp('node_modules/pdfjs-dist/cmaps',join(siteDir,'public/pdfjs/cmaps'),{ recursive:true }),
  cp('node_modules/pdfjs-dist/wasm',join(siteDir,'public/pdfjs/wasm'),{ recursive:true }),
  cp('node_modules/pdfjs-dist/LICENSE',join(siteDir,'public/pdfjs/LICENSE')),
  ...assets.map(file => cp(join('public',file),join(siteDir,'public',file))),
  ...['manifest.webmanifest','sw.js'].map(file => cp(file,join(siteDir,file))),
  ...domain.map(file => cp(join('server',file + '.mjs'),join(shared,'server',file + '.mjs'))),
  ...['index.mjs','handler.mjs','deno.json'].map(file => cp(join('deployment','edge',file),join(functionDir,file))),
  cp(join('deployment','edge','config.toml'),join(projectDir,'supabase','config.toml')),
  ...['itinerary.js','notice-text.js','parts.js','roles.js','time.js'].map(file => cp(join('src',file),join(shared,'src',file))),
  writeFile(join(functionDir,'site.mjs'),'export const defaultSite = ' + JSON.stringify(pages.href) + ';\n'),
  writeFile(join(projectDir,'schema.sql'),migration(postgresSql.join('\n'))),
  ...postgresSql.slice(1).map((_,index) => {
    const version = index + 1;
    return writeFile(join(projectDir,'upgrade-from-v' + version + '.sql'),migration(postgresSql.slice(version).join('\n')));
  }),
  writeFile(join(siteDir,'src','runtime.js'), 'export const apiBase = ' + JSON.stringify(edge.href + '/api') + ';\n'),
  writeFile(join(siteDir,'index.html'),html.replace('<head>','<head>\n    <meta http-equiv="Content-Security-Policy" content="' + csp + '">')),
  writeFile(join(siteDir,'.nojekyll'),''),
]);
const files = await readdir(siteDir);
console.log('Pages: ' + siteDir + ' · ' + files.length + ' entradas');
console.log('Supabase Functions: ' + projectDir);
