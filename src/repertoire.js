import { actionLink, back, bindForm, button, empty, errorRegion, esc, field, header, icon, instrument, matchesScore, normalize,
  options, pill, row, sectionTitle, segment } from './ui.js';
import { downloadPdf, downloadScores, removePdf, savePdf } from './storage.js';
import { showPdfViewer } from './pdf-viewer.js';
import { audioPlayer, bindRecordings, encodeRecording, recordingControls, stopRecording } from './recordings.js';
import { pdfContent } from './management.js';
import { canManageRepertoire } from './roles.js';
import { optionLists } from './part-options.js';

let scope = 'all';
let query = '';
let genre = '';
const canManageScores = state => !state.offline && canManageRepertoire(state.member.role);
const comparePart = new Intl.Collator('es',{ numeric:true, sensitivity:'base' }).compare;
const byScorePart = (a,b) => comparePart(a.instrument,b.instrument) || comparePart(a.voice,b.voice) || comparePart(a.name,b.name);

export function repertoire(content, ctx, id, action) {
  if (id === 'archivo') return archive(content,ctx);
  if (id === 'validacion') return validation(content,ctx);
  if (id === 'descarga') return downloadSelection(content,ctx);
  if (id === 'reemplazo') return replacement(content,ctx,action);
  if (id) return workPage(content,ctx,id);
  const { state } = ctx;
  const management = canManageRepertoire(state.member.role);
  const currentScope = () => management ? scope : 'mine';
  const genres = [...new Set(state.data.works.map(work => work.genre).filter(Boolean))].sort((a,b) => a.localeCompare(b,'es'));
  if (!genres.includes(genre)) genre = '';
  const uploadTools = canManageScores(state) ? '<div class="catalog-management" role="group" aria-label="Gestión de partituras">' +
    '<a class="button primary" href="#/repertorio/archivo">' + icon('upload') + '<span>Cargar partituras</span></a>' +
    '<a class="button secondary" href="#/repertorio/validacion">' + icon('check-ring') + '<span>Validar partituras</span></a></div>' : '';
  const hasPublished = state.data.works.some(work => work.scores.some(file => file.approved && !file.archived));
  const downloadTools = !state.offline && hasPublished ?
    (!management ? '<button class="button primary" type="button" id="download-mine">' + icon('download') +
      'Descargar mis partituras</button>' : '') + actionLink('Descarga por lotes','#/repertorio/descarga','download') : '';
  const tools = uploadTools || downloadTools ? '<div class="catalog-actions">' + uploadTools +
    (downloadTools ? '<div class="actions">' + downloadTools + '</div>' : '') + '</div>' : '';
  content.innerHTML = header('Repertorio',management ? 'Partituras y grabaciones de la banda' : 'Partituras de tu atril y grabaciones') + tools +
    '<div class="stack catalog-panel"><div class="card catalog-filters"><div class="search-field">' + icon('search') +
    '<label><span class="sr-only">Buscar por título, autoría o género</span><input type="search" name="query" autocomplete="off" ' +
    'placeholder="Buscar partituras" value="' + esc(query) + '"></label></div>' +
    '<label>Género<select name="genre"><option value="">Todos los géneros</option>' +
    options(Object.fromEntries(genres.map(value => [value,value])),genre) + '</select></label></div>' +
    (management ? segment('Partituras',[['mine','Mis partituras','repertorio'],['all','Todas','list']],scope) : '') +
    '<div id="catalog-part" class="catalog-part"></div></div><div id="works" class="stack"></div>';
  const search = content.querySelector('input');
  const genreControl = content.querySelector('[name="genre"]');
  const tabs = content.querySelector('.segments');
  const list = content.querySelector('#works');
  const visible = () => state.data.works
    .filter(work => (!genre || genre === work.genre) &&
      normalize(work.title + ' ' + work.authors + ' ' + work.genre).includes(normalize(query)))
    .map(work => ({ ...work, scores:work.scores.filter(file => currentScope() === 'all' ?
      !file.archived && (file.approved || canManageScores(state)) : matchesScore(file,state.member))
      .sort(byScorePart) }))
    .filter(work => work.scores.length || work.audio_name || work.youtube || (canManageScores(state) && currentScope() === 'all'));

  function show() {
    const works = visible();
    const openWorks = new Set([...list.querySelectorAll('details[open]')].map(card => card.dataset.work));
    if (!list.hasChildNodes() && works.length) openWorks.add(works[0].id);
    const part = instrument(state.member);
    const scopeHint = content.querySelector('#catalog-part');
    scopeHint.hidden = currentScope() !== 'mine' || !part;
    scopeHint.innerHTML = part ? '<span class="tile">' + icon('repertorio') +
      '</span><div><p class="eyebrow">Tu atril</p><strong>' + part + '</strong></div>' : '';
    list.innerHTML = works.length ? works.map(work =>
      '<details class="card catalog-work" data-work="' + esc(work.id) + '"' + (openWorks.has(work.id) ? ' open' : '') +
      '><summary class="catalog-work-summary"><span class="tile">' + icon('repertorio') + '</span>' +
      '<span class="catalog-work-heading"><strong>' + esc(work.title) + '</strong><span class="muted">' +
      [work.authors,work.genre].filter(Boolean).map(esc).join(' · ') + '</span></span>' +
      '<span class="catalog-work-count">' + (work.scores.length ?
        work.scores.length + (work.scores.length === 1 ? ' partitura' : ' partituras') :
        work.audio_name || work.youtube ? 'Grabación' : 'Sin partituras') +
      icon('right') + '</span></summary><div class="catalog-work-files">' + work.scores.map(file => scoreRow(file,ctx)).join('') + '</div>' +
      actionLink('Ver obra','#/repertorio/' + work.id) + '</details>').join('') :
      empty(query || genre ? 'No hay obras que coincidan con la búsqueda.' :
        currentScope() === 'mine' ? 'Aún no hay partituras para tu instrumento y voz.' : 'El catálogo aún no tiene partituras disponibles.');
    bindScores(list,ctx,works.flatMap(work => work.scores),show);
  }

  search.oninput = () => { query = search.value; show(); };
  genreControl.onchange = () => { genre = genreControl.value; show(); };
  if (tabs) tabs.onclick = event => {
    const selected = event.target.closest('button');
    if (!selected) return;
    scope = selected.dataset.value;
    for (const control of tabs.querySelectorAll('button')) control.setAttribute('aria-pressed',String(control === selected));
    show();
  };
  const download = content.querySelector('#download-mine');
  if (download) download.onclick = () => runDownload(download,ctx);
  show();
}

async function runDownload(control,ctx,ids) {
  control.disabled = true;
  try {
    await downloadScores(ctx.state.member.id,ids);
  } catch (error) {
    ctx.networkFailure(error);
    ctx.toast(error.message);
  } finally {
    control.disabled = false;
  }
}

function downloadSelection(content,ctx) {
  const previous = back('Repertorio','#/repertorio');
  if (ctx.state.offline) {
    content.innerHTML = previous + empty('Conéctate para descargar un lote de partituras.');
    return;
  }
  const files = ctx.state.data.works.flatMap(work => work.scores.filter(file => file.approved && !file.archived)
    .map(file => ({ ...file, title:work.title, authors:work.authors })));
  content.innerHTML = previous + header('Descarga por lotes','Partituras publicadas') + (files.length ?
    '<div class="card stack">' + field('query','Buscar por obra, instrumento o voz','type="search" autocomplete="off"') +
    '<div class="actions">' + button('Seleccionar visibles','secondary','type="button" id="select-visible"') +
    button('Limpiar selección','quiet','type="button" id="clear-selection"') + '</div>' +
    '<div class="row-list" id="download-options"></div><p class="muted" role="status" id="download-count"></p>' +
    '<div class="actions">' + button('Descargar ZIP','primary','type="button" id="download-selection"') + '</div></div>' :
    empty('No hay partituras disponibles para descargar.'));
  if (!files.length) return;
  const selected = new Set();
  const target = content.querySelector('#download-options');
  const query = content.querySelector('[name="query"]');
  const save = content.querySelector('#download-selection');
  const select = content.querySelector('#select-visible');
  const clear = content.querySelector('#clear-selection');
  const visible = () => files.filter(file => normalize([file.title,file.authors,file.name,file.instrument,file.voice].join(' '))
    .includes(normalize(query.value)));
  function status() {
    content.querySelector('#download-count').textContent = selected.size + (selected.size === 1 ? ' partitura seleccionada' : ' partituras seleccionadas');
    save.disabled = clear.disabled = selected.size === 0;
    select.disabled = !visible().some(file => !selected.has(file.id));
  }
  function draw() {
    const results = visible();
    target.innerHTML = results.length ? results.map(file => '<label class="row"><input type="checkbox" value="' + esc(file.id) +
      '"' + (selected.has(file.id) ? ' checked' : '') + '><span class="row-copy"><strong>' + esc(file.title) +
      '</strong><span>' + esc([file.instrument,file.voice,file.name].filter(Boolean).join(' · ')) + '</span></span></label>').join('') :
      empty('No hay partituras que coincidan con la búsqueda.');
    status();
  }
  target.onchange = ({target: box}) => {
    if (box.checked) selected.add(box.value);
    else selected.delete(box.value);
    status();
  };
  query.oninput = draw;
  select.onclick = () => { for (const file of visible()) selected.add(file.id); draw(); };
  clear.onclick = () => { selected.clear(); draw(); };
  save.onclick = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    const controls = [query,select,clear,...target.querySelectorAll('input')];
    controls.forEach(control => { control.disabled = true; });
    await runDownload(save,ctx,ids);
    controls.forEach(control => { control.disabled = false; });
    status();
  };
  draw();
}

function scoreStatus(file, state) {
  const saved = state.saved.has(file.id);
  const status = file.archived ? 'Versión anterior' : !file.approved ? 'Pendiente de validación' :
    saved ? 'Guardada en este dispositivo' : 'Disponible en línea';
  return pill(status, file.archived ? '' : !file.approved ? 'waiting' : saved ? 'good' : 'info');
}

function scoreSize(file) {
  const size = new Intl.NumberFormat('es-ES',{ maximumFractionDigits:1 }).format(file.bytes / 1024);
  return 'PDF · ' + size + ' KB';
}

function scoreButton(label,glyph,style,attributes) {
  return button(label,style,attributes).replace('>','>' + icon(glyph) + '<span class="score-action-label">').replace('</button>','</span></button>');
}

function scoreActions(file, state) {
  const saved = state.saved.has(file.id);
  return '<div class="score-primary-actions" role="group" aria-label="Acciones de la partitura">' + (!state.offline || saved ? scoreButton('Ver','eye','quiet','data-view="' + file.id + '" aria-label="Ver partitura" title="Ver partitura"') +
      scoreButton('Descargar','download','secondary','data-download="' + file.id + '" aria-label="Descargar partitura" title="Descargar PDF"') : '') +
    (!saved && !state.offline && file.approved && !file.archived ?
      scoreButton('Guardar','file','secondary','title="Guardar sin conexión" data-save="' + file.id + '" aria-label="Guardar partitura sin conexión"') : '') +
    '</div>' + (!file.approved && canManageScores(state) ?
      button('Validar distribución','secondary','data-approve="' + file.id + '"') +
      button('Descartar PDF','quiet','data-discard="' + file.id + '"') : '') +
    (state.offline && !saved ? '<span class="muted">Necesitas conexión.</span>' : '');
}

function scoreRow(file, { state }) {
  return '<div class="score-row"><span class="tile">' + icon('file') + '</span><div class="row-copy"><strong>' +
    instrument(file) + '</strong><div class="score-meta">' + (!file.voice?.trim() ? pill('Todas las voces') : '') +
    '<span class="muted">' + scoreSize(file) + '</span>' +
    scoreStatus(file,state) + '</div></div><div class="score-actions">' + scoreActions(file,state) + '</div></div>';
}

function scoreAudioControls(file,state) {
  if (!file.approved || file.archived) return '';
  const path = '/files/' + encodeURIComponent(file.id) + '/audio';
  const status = file.audio_status;
  const player = label => audioPlayer(path,'Audio de ' + [file.instrument,file.voice].filter(Boolean).join(' · '),{ label, practice:true });
  if (!canManageScores(state)) {
    if (status !== 'published') return '';
    return state.offline ? '<p class="muted">Conéctate para escuchar tu parte.</p>' : player('Escuchar mi parte');
  }
  const command = (action,label,tone = 'secondary') =>
    button(label,tone,'type="button" data-score-audio="' + action + '"');
  const correction = '<details class="score-audio-correction"><summary>Subir audio corregido</summary>' +
    '<form class="stack" data-score-audio-replace><label>Archivo de audio<input name="audio" type="file" required ' +
    'accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav"></label>' + errorRegion +
    button('Guardar para revisión','secondary') + '</form></details>';
  let controls;
  if (status === 'published') controls = player('Escuchar mi parte') + command('withdraw','Retirar de publicación','quiet');
  else if (status === 'review') controls = '<p class="muted">Comprueba la interpretación antes de publicarla.</p>' +
    player('Escuchar borrador') + '<div class="actions">' + command('publish','Publicar audio','primary') +
    command('discard','Descartar borrador','quiet') + '</div>' +
    (file.audio_has_musicxml ? '<a href="/api' + path + '/musicxml" download="partitura.mxl">Descargar MusicXML para corregir</a>' : '') + correction;
  else if (status === 'queued' || status === 'running') controls =
    '<p class="muted" role="status">' + (status === 'queued' ? 'Conversión en cola.' : 'Convirtiendo el PDF…') + '</p>' +
    command('refresh','Consultar estado');
  else if (status === 'failed') controls = '<p class="muted">No se pudo generar el audio de este PDF.</p>' +
    command('generate','Reintentar conversión') + correction;
  else controls = command('generate','Generar audio');
  return '<div class="score-audio stack"><strong>Audio de la partitura</strong>' + controls + '</div>';
}

function scoreDisclosure(file, state, open, replace) {
  return '<details class="score-disclosure" data-score="' + esc(file.id) + '"' + (open ? ' open' : '') +
    '><summary class="score-summary"><span class="tile">' + icon('file') + '</span>' +
    '<span class="score-summary-copy"><strong>' + (instrument(file) || esc(file.name)) +
    '</strong><span class="muted">' + scoreSize(file) + '</span>' + scoreStatus(file,state) + '</span>' +
    '<span class="score-chevron">' + icon('right') + '</span></summary>' +
    '<div class="score-disclosure-body"><p class="muted">' + esc(file.name) + '</p><div class="score-actions">' +
    scoreActions(file,state) + (replace ? actionLink('Subir nueva versión','#/repertorio/reemplazo/' + file.id,'upload') : '') +
    '</div>' + scoreAudioControls(file,state) + '</div></details>';
}

function validation(content,ctx) {
  const previous = back('Repertorio','#/repertorio');
  if (!canManageScores(ctx.state)) {
    content.innerHTML = previous + empty('Validar partituras requiere permisos de gestión y conexión.');
    return;
  }
  const works = ctx.state.data.works.map(work => ({ ...work, scores:work.scores.filter(file => !file.approved) }))
    .filter(work => work.scores.length);
  const files = works.flatMap(work => work.scores);
  const batchAction = files.length ? button('Validar lote completo','primary','type="button" id="approve-batch"') : '';
  content.innerHTML = previous + header('Validar partituras','Revisión de distribución',batchAction,
    files.length + (files.length === 1 ? ' PDF pendiente' : ' PDF pendientes')) + (files.length ? '<div class="stack">' + works.map(work =>
      '<section class="card stack">' + sectionTitle(work.title) + '<div class="row-list">' +
      work.scores.map(file => '<div class="validation-file"><p class="muted">' + esc(file.name) + '</p>' + scoreRow(file,ctx) + '</div>').join('') +
      '</div></section>').join('') + '</div>' : empty('No hay partituras pendientes de validación.'));
  bindScores(content,ctx,files,() => validation(content,ctx));
  const batch = content.querySelector('#approve-batch');
  if (!batch) return;
  batch.onclick = async () => {
    const controls = [batch,...content.querySelectorAll('[data-approve], [data-discard]')];
    if (controls.some(control => control.disabled)) return;
    for (const control of controls) control.disabled = true;
    const route = location.hash;
    const account = ctx.state.member.id;
    const publication = files.length === 1 ? 'Se publicará el PDF pendiente' : 'Se publicarán los ' + files.length + ' PDF pendientes';
    const replacementNotice = files.some(file => file.replaces_id) ? ' Las versiones sustituidas pasarán al historial.' : '';
    try {
      if (!await ctx.confirmAction('¿Validar el lote completo?',
        publication + ' según su instrumento y voz.' + replacementNotice,'Validar lote')) return;
      const { approved } = await ctx.api('/scores/approve','PUT',{ ids:files.map(file => file.id) },30000);
      ctx.toast(approved ? approved + (approved === 1 ? ' partitura publicada' : ' partituras publicadas') :
        'El lote ya estaba validado');
      await ctx.refresh();
      if (location.hash === route && ctx.state.member?.id === account) validation(content,ctx);
    } catch (error) {
      ctx.networkFailure(error);
      ctx.toast(error.status === 404 ? error.message + ' Actualiza la página para revisar los PDF pendientes.' : error.message);
    } finally {
      for (const control of controls) control.disabled = false;
    }
  };
}

function workPage(content,ctx,id) {
  const { state } = ctx;
  const work = state.data.works.find(item => item.id === id);
  const previous = back('Repertorio','#/repertorio');
  if (!work) {
    content.innerHTML = previous + empty('Obra no encontrada.');
    return;
  }
  const manager = canManageRepertoire(state.member.role);
  const current = work.scores.filter(file => manager ? !file.archived : matchesScore(file,state.member)).sort(byScorePart);
  const archived = manager ? work.scores.filter(file => file.archived).sort(byScorePart) : [];
  const expanded = new Set([...content.querySelectorAll('.score-disclosure[open]')].map(item => item.dataset.score));
  const recordings = recordingControls(work,state.offline);
  const editRecording = canManageScores(state) ? '<form id="work-recording" class="stack">' +
    '<label>' + (work.audio_name ? 'Sustituir audio' : 'Subir audio') + '<input type="file" name="audio" ' +
    'accept=".mp3,.m4a,.wav,audio/mpeg,audio/mp4,audio/wav"></label><p class="muted">MP3, M4A o WAV · Hasta 12 MB</p>' +
    (work.audio_name ? '<p class="muted">' + esc(work.audio_name) + '</p><label class="choice">' +
      '<input type="checkbox" name="removeAudio"><span>Retirar el audio</span></label>' : '') +
    field('youtube','Enlace de YouTube','type="url" maxlength="2048" placeholder="https://youtu.be/…" ',work.youtube) +
    errorRegion + '<div class="actions">' + button('Guardar grabación','secondary') + '</div></form>' : '';
  content.innerHTML = previous + header(work.title,[work.authors,work.genre].filter(Boolean).join(' · ')) +
    (recordings || editRecording ? '<section class="card stack"><h2>Grabación de la marcha</h2>' +
      recordings + editRecording + '</section>' : '') +
    '<section>' + sectionTitle('Partituras','', '',pill(current.length)) + (current.length ? '<div class="row-list">' +
      current.map(file => scoreDisclosure(file,state,expanded.has(file.id),
        canManageScores(state) && file.approved && !current.some(item => item.replaces_id === file.id))).join('') + '</div>' :
      empty('Aún no hay partituras para esta obra.')) + '</section>' + (archived.length ?
      '<section>' + sectionTitle('Versiones anteriores') + '<div class="row-list">' + archived.map(file =>
        scoreDisclosure(file,state,expanded.has(file.id),false)).join('') + '</div></section>' : '');
  bindScores(content,ctx,[...current,...archived],() => workPage(content,ctx,id));
  bindRecordings(content,ctx);
  bindScoreAudio(content,ctx,current,() => workPage(content,ctx,id));
  const recordingForm = content.querySelector('#work-recording');
  if (recordingForm) bindForm(recordingForm,async ({audio,youtube}) => {
    const removeAudio = Boolean(recordingForm.elements.removeAudio?.checked);
    if (removeAudio && audio?.size) throw new Error('Elige entre sustituir el audio o retirarlo.');
    const file = audio?.size ? { name:audio.name,content:await encodeRecording(audio) } : {};
    await ctx.api('/works/' + id + '/recording','PUT',{ youtube,removeAudio,...file },90000);
    await ctx.refresh();
    ctx.toast('Grabación actualizada');
    if (recordingForm.isConnected) ctx.render();
  });
}

function bindScoreAudio(content,ctx,files,draw) {
  const messages = {
    generate:'Conversión solicitada', publish:'Audio publicado', withdraw:'Audio retirado', discard:'Borrador descartado',
    replace:'Audio corregido guardado para revisión',
  };
  for (const section of content.querySelectorAll('.score-audio')) {
    const file = files.find(item => item.id === section.closest('[data-score]').dataset.score);
    async function run(action, input = {}) {
      if (action !== 'refresh') {
        await ctx.api('/files/' + file.id + '/audio/' + action,'POST',{ revision:file.audio_revision, ...input },90000);
        ctx.toast(messages[action]);
      }
      await ctx.refresh();
      if (section.isConnected) {
        stopRecording();
        draw();
        content.querySelector('[data-score="' + file.id + '"] summary')?.focus({ preventScroll:true });
      }
    }
    for (const control of section.querySelectorAll('[data-score-audio]')) control.onclick = async () => {
      control.disabled = true;
      try {
        const action = control.dataset.scoreAudio;
        if (action === 'discard' && !await ctx.confirmAction('¿Descartar el borrador?',file.name,'Descartar audio')) return;
        await run(action);
      } catch (error) {
        ctx.networkFailure(error);
        ctx.toast(error.message);
      } finally {
        control.disabled = false;
      }
    };
    const correction = section.querySelector('[data-score-audio-replace]');
    if (correction) bindForm(correction,async ({ audio }) => {
      await run('replace',{ name:audio.name,content:await encodeRecording(audio) });
    });
  }
}

function replacement(content,ctx,id) {
  const work = ctx.state.data.works.find(work => work.scores.some(file => file.id === id));
  const previous = back('Repertorio',work ? '#/repertorio/' + work.id : '#/repertorio');
  const file = work?.scores.find(file => file.id === id && file.approved && !file.archived);
  if (!canManageScores(ctx.state) || !file) {
    content.innerHTML = previous + empty('La partitura no está disponible para sustituir.');
    return;
  }
  content.innerHTML = previous + header('Subir nueva versión',work.title) + '<form class="card stack"><p>' +
    esc([file.name,file.instrument,file.voice].filter(Boolean).join(' · ')) + '</p>' +
    '<p class="muted">La versión actual seguirá disponible hasta que valides la nueva.</p>' +
    '<label>Nuevo PDF<input type="file" name="pdf" accept="application/pdf,.pdf" required></label>' + errorRegion +
    '<div class="actions">' + button('Guardar para validación') + '</div></form>';
  bindForm(content.querySelector('form'),async ({pdf}) => {
    await ctx.api('/files/' + file.id + '/replace','POST',{ name:pdf.name,content:await pdfContent(pdf) },30000);
    await ctx.refresh();
    ctx.toast('Nueva versión pendiente de validación');
    ctx.go('#/repertorio/validacion');
  });
}

function bindScores(content, ctx, files, draw) {
  for (const control of content.querySelectorAll('[data-save], [data-view], [data-open], [data-download], [data-remove], [data-approve], [data-discard]')) {
    control.addEventListener('click', async () => {
      control.disabled = true;
      const { save, view, open, download, remove, approve, discard } = control.dataset;
      const file = files.find(item => item.id === (save ?? view ?? open ?? download ?? remove ?? approve ?? discard));
      const account = ctx.state.member.id;
      try {
        if (save) {
          await savePdf(account,file);
          if (ctx.state.member?.id !== account) return;
          ctx.state.saved.add(file.id);
          ctx.toast('Partitura guardada en este dispositivo');
          draw();
        } else if (view || open) {
          showPdfViewer({ ...file,title:ctx.state.data.works.find(work => work.scores.some(score => score.id === file.id))?.title },ctx);
        } else if (download) {
          await downloadPdf(account,file,ctx.state.saved.has(file.id));
        } else if (remove) {
          await removePdf(account,file);
          ctx.state.saved.delete(file.id);
          ctx.toast('Descarga retirada de Calvario');
          draw();
        } else if (approve && await ctx.confirmAction('¿Validar distribución?',
          'Publicar ' + file.name + ' para su instrumento y voz.' +
            (file.replaces_id ? ' La versión anterior pasará al historial.' : ''),'Validar')) {
          await ctx.api('/files/' + file.id + '/approve','PUT',{});
          await ctx.refresh();
          ctx.toast('Partitura publicada');
          draw();
        } else if (discard && await ctx.confirmAction('¿Descartar el PDF pendiente?',file.name,'Descartar')) {
          await ctx.api('/files/' + file.id,'DELETE',{});
          await ctx.refresh();
          ctx.toast('PDF descartado');
          draw();
        }
      } catch (error) {
        ctx.networkFailure(error);
        ctx.toast(error.message);
      } finally {
        control.disabled = false;
      }
    });
  }
}

export function downloads(content,ctx) {
  const files = ctx.state.data.works.flatMap(work => work.scores
    .filter(file => ctx.state.saved.has(file.id)).map(file => ({ ...file, title:work.title })));
  content.innerHTML = back('Perfil','#/perfil') + header('Descargas','Partituras guardadas en este dispositivo') +
    (files.length ? '<div class="row-list">' + files.map(file => '<div class="score-row"><span class="tile">' + icon('file') +
      '</span><div class="row-copy"><strong>' + esc(file.title) + '</strong><span class="muted">' +
      [file.instrument,file.voice].filter(Boolean).map(esc).join(' · ') + '</span></div><div class="score-actions">' +
      scoreButton('Ver','eye','quiet','data-open="' + file.id + '"') +
      scoreButton('Descargar','download','secondary','data-download="' + file.id + '"') +
      button('Retirar descarga','secondary','data-remove="' + file.id + '"') + '</div></div>').join('') + '</div>' :
      empty('Todavía no tienes partituras guardadas.')) +
    '<p class="muted">Retirar una descarga libera espacio en Calvario. Las copias exportadas quedan en tu dispositivo.</p>';
  bindScores(content,ctx,files,() => downloads(content,ctx));
}

function archive(content,ctx) {
  const { state } = ctx;
  const previous = back('Repertorio','#/repertorio');
  if (!canManageScores(state)) {
    content.innerHTML = previous + empty('Cargar partituras requiere permisos y conexión.');
    return;
  }
  const works = Object.fromEntries(state.data.works.map(work => [work.id,work.title]));
  const workFields = '<div class="stack">' + field('title','Título','required maxlength="150"') +
    field('authors','Autoría','required maxlength="250"') + field('genre','Género','maxlength="80" list="genre-options"') + '</div>';
  content.innerHTML = previous + header('Carga de partituras','Archivo musical') + '<div class="event-layout"><form id="work" class="card stack"><h2>Obras</h2>' +
    (Object.keys(works).length ? '<label>Obra<select name="existing"><option value="">Nueva obra</option>' +
      options(works) + '</select></label>' : '') + workFields +
    errorRegion + button('Crear obra','primary','id="save-work"') + '</form><section class="card stack"><h2>Cargar partituras</h2>' +
    (Object.keys(works).length ? '<label class="upload-zone" id="batch-drop">' + icon('upload') +
      '<strong>Seleccionar o arrastrar archivos PDF</strong><span class="muted">Hasta 20 archivos por lote · 5 MB por PDF</span>' +
      '<input type="file" id="batch" multiple accept="application/pdf,.pdf"></label>' +
      '<div id="file-forms" class="stack"><p class="muted">Los PDF quedan pendientes de validación.</p></div>' :
      '<p class="muted">Crea una obra antes de cargar partituras.</p>') + '</section></div>' + optionLists(state.data.catalogValues);
  const workForm = content.querySelector('#work');
  function chooseWork() {
    const chosen = state.data.works.find(work => work.id === workForm.elements.existing?.value);
    for (const key of ['title','authors','genre']) workForm.elements[key].value = chosen?.[key] ?? '';
    workForm.querySelector('#save-work').textContent = chosen ? 'Guardar datos de la obra' : 'Crear obra';
  }
  if (workForm.elements.existing) workForm.elements.existing.onchange = chooseWork;
  bindForm(workForm,async ({existing,title,authors,genre}) => {
    if (content.querySelector('#batch')?.disabled) throw new Error('Espera a que termine la carga de PDF.');
    const batchRoot = content.querySelector('#file-forms');
    if (batchRoot?.querySelector('form:not([data-saved])') && !await ctx.confirmAction('¿Guardar la obra?',
      'Para actualizar el catálogo se cerrará el lote de PDF que todavía no has guardado.','Guardar obra')) return;
    await ctx.api('/works' + (existing ? '/' + existing : ''), existing ? 'PUT' : 'POST', { title,authors,genre });
    await ctx.refresh();
    ctx.toast(existing ? 'Datos de la obra actualizados' : 'Obra creada');
    archive(content,ctx);
  });
  const batch = content.querySelector('#batch');
  if (!batch) return;
  const forms = content.querySelector('#file-forms');
  const drop = content.querySelector('#batch-drop');
  drop.ondragover = event => { event.preventDefault(); if (!batch.disabled) drop.classList.add('dragging'); };
  drop.ondragleave = event => { if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging'); };
  drop.ondrop = event => {
    event.preventDefault();
    drop.classList.remove('dragging');
    if (!batch.disabled && event.dataTransfer.files.length) { batch.value = ''; draw([...event.dataTransfer.files]); }
  };
  batch.onchange = () => draw([...batch.files]);
  function draw(files) {
    if (files.length > 20) {
      batch.value = '';
      forms.innerHTML = '<p role="alert">Selecciona hasta 20 PDF por lote.</p>';
      return;
    }
    forms.innerHTML = (files.length ? '<p class="muted">' + files.length + ' PDF en el lote</p>' : '') +
      files.map((file,i) => '<form data-index="' + i + '" class="batch-form stack"><div class="member-heading"><span class="tile">' +
      icon('file') + '</span><h3>' + esc(file.name) + '</h3></div><label>Obra<select name="work" required><option value="">Elige una obra</option>' + options(works) +
      '</select></label><div class="field-grid">' + field('instrument','Instrumento','required maxlength="80" list="instrument-options"') +
      field('voice','Voz','maxlength="80" list="voice-options"') + '</div>' + errorRegion +
      button('Guardar para validación','secondary') + '</form>').join('') +
      (files.length > 1 ? button('Guardar lote','primary','id="save-batch"') : '');
    async function upload(input,form) {
      const file = files[Number(form.dataset.index)];
      const payload = { name:file.name, instrument:input.instrument, voice:input.voice, content:await pdfContent(file) };
      await ctx.api('/works/' + input.work + '/scores','POST',payload,30000);
      form.dataset.saved = 'true';
      form.innerHTML = '<h3>' + esc(file.name) + '</h3>' + pill('Pendiente de validación','good');
    }
    for (const form of forms.querySelectorAll('form')) bindForm(form,async input => {
      if (batch.disabled) return;
      batch.disabled = true;
      try {
        await upload(input,form);
        await ctx.refresh();
      } catch (error) {
        ctx.networkFailure(error);
        throw error;
      } finally {
        batch.disabled = false;
      }
    });
    const saveBatch = forms.querySelector('#save-batch');
    if (saveBatch) saveBatch.onclick = async () => {
      if (batch.disabled) return;
      const pending = [...forms.querySelectorAll('form:not([data-saved])')];
      if (!pending.length) return;
      batch.disabled = true;
      saveBatch.disabled = true;
      for (const control of forms.querySelectorAll('form button')) control.disabled = true;
      let saved = 0;
      try {
        for (const form of pending) {
          const errorRegion = form.querySelector('.form-error');
          errorRegion.hidden = true;
          if (!form.checkValidity()) {
            errorRegion.textContent = 'Indica la obra y el instrumento.';
            errorRegion.hidden = false;
            continue;
          }
          try {
            await upload(Object.fromEntries(new FormData(form)),form);
            saved++;
          } catch (error) {
            errorRegion.textContent = error.message;
            errorRegion.hidden = false;
            ctx.networkFailure(error);
            if (error.status === 401 || error.code === 'inactive' || error.code === 'account_changed') break;
          }
        }
        ctx.toast(saved + ' PDF guardados para validación · ' + (pending.length - saved) + ' pendientes en el lote');
        if (saved) await ctx.refresh();
      } catch (error) {
        ctx.networkFailure(error);
        ctx.toast(error.message);
      } finally {
        batch.disabled = false;
        saveBatch.disabled = false;
        for (const control of forms.querySelectorAll('form button')) control.disabled = false;
      }
    };
  }
}
