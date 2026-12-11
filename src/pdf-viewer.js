import { esc, icon } from './ui.js';
import { downloadPdf, scorePdf } from './storage.js';

let activeViewer;
let library;
const assets = new URL('../public/pdfjs/',import.meta.url);
const compactViewer = matchMedia('(max-width: 540px), (pointer: coarse)');

export function showPdfViewer(file,ctx) {
  activeViewer?.();
  const account = ctx.state.member.id;
  const saved = ctx.state.saved.has(file.id);
  const dialog = document.createElement('dialog');
  dialog.className = 'pdf-viewer';
  dialog.setAttribute('aria-labelledby','pdf-viewer-title');
  dialog.innerHTML = '<div class="pdf-viewer-frame"><header class="pdf-viewer-head" id="pdf-viewer-head"><div><h2 id="pdf-viewer-title">' + esc(file.title || file.name) +
    '</h2><p class="muted">' + esc([file.instrument,file.voice].filter(Boolean).join(' · ')) + '</p></div>' +
    '<button type="button" class="button quiet" data-close aria-label="Cerrar visor">' + icon('close') + 'Cerrar</button></header>' +
    '<div class="pdf-toolbar" id="pdf-viewer-toolbar" role="group" aria-label="Controles de la partitura">' +
    '<div class="pdf-toolbar-group pdf-pagination" role="group" aria-label="Páginas">' +
    '<button type="button" class="button quiet" data-prev aria-label="Página anterior" disabled>' + icon('left') + '</button>' +
    '<span data-page aria-live="polite">Cargando…</span>' +
    '<button type="button" class="button quiet" data-next aria-label="Página siguiente" disabled>' + icon('right') + '</button></div>' +
    '<div class="pdf-toolbar-group pdf-zoom" role="group" aria-label="Zoom">' +
    '<button type="button" class="button quiet" data-out aria-label="Reducir zoom" disabled>−</button>' +
    '<button type="button" class="button quiet" data-fit aria-label="Ajustar al ancho" disabled>Ajustar</button>' +
    '<button type="button" class="button quiet" data-in aria-label="Ampliar zoom" disabled>+</button></div>' +
    '<div class="pdf-toolbar-group pdf-actions" role="group" aria-label="Acciones del visor">' +
    '<button type="button" class="button secondary" data-fullscreen aria-label="Pantalla completa" title="Pantalla completa">' +
    icon('expand') + '<span>Pantalla completa</span></button>' +
    '<button type="button" class="button secondary" data-download aria-label="Descargar partitura" disabled>' + icon('download') + '<span>Descargar</span></button></div></div>' +
    '<p class="pdf-feedback muted" role="status">Cargando partitura…</p><div class="pdf-paper" tabindex="0" aria-label="Partitura">' +
    '<canvas role="img" aria-label="Página de la partitura"></canvas></div>' +
    '<button type="button" class="button secondary pdf-controls-toggle" hidden aria-expanded="true" ' +
    'aria-controls="pdf-viewer-head pdf-viewer-toolbar" aria-label="Ocultar controles" title="Ocultar controles">' +
    icon('eye-off') + '</button></div>';
  document.body.append(dialog);
  const origin = document.activeElement;
  const paper = dialog.querySelector('.pdf-paper');
  const frame = dialog.querySelector('.pdf-viewer-frame');
  const toolbar = dialog.querySelector('.pdf-toolbar');
  const fullscreen = dialog.querySelector('[data-fullscreen]');
  const controlsToggle = dialog.querySelector('.pdf-controls-toggle');
  const canvas = dialog.querySelector('canvas');
  const feedback = dialog.querySelector('.pdf-feedback');
  const controls = Object.fromEntries(['prev','next','out','fit','in','download','page'].map(name => [name,dialog.querySelector('[data-' + name + ']')]));
  let closed = false, documentPdf, loading, rendering, pageNumber = 1, zoom = 1;
  let drawing = false, renderedWidth = 0, nativeFullscreen = false;
  function pageWidth() {
    const {paddingLeft,paddingRight} = getComputedStyle(paper);
    return Math.max(120,paper.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight));
  }
  function positionToolbar() {
    if (compactViewer.matches) paper.after(toolbar);
    else feedback.before(toolbar);
  }
  const resize = new ResizeObserver(() => {
    if (!drawing && pageWidth() !== renderedWidth) render();
  });
  function showControls(visible) {
    dialog.classList.toggle('controls-hidden',!visible);
    const label = visible ? 'Ocultar controles' : 'Mostrar controles';
    controlsToggle.setAttribute('aria-expanded',String(visible));
    controlsToggle.setAttribute('aria-label',label);
    controlsToggle.title = label;
    controlsToggle.innerHTML = icon(visible ? 'eye-off' : 'eye');
  }
  function setExpanded(expanded) {
    const restoreFocus = !expanded && document.activeElement === controlsToggle;
    dialog.classList.toggle('expanded',expanded);
    if (!expanded) showControls(true);
    controlsToggle.hidden = !expanded;
    const label = expanded ? 'Salir de pantalla completa' : 'Pantalla completa';
    fullscreen.setAttribute('aria-label',label);
    fullscreen.title = label;
    fullscreen.innerHTML = icon(expanded ? 'collapse' : 'expand') + '<span>' + label + '</span>';
    if (restoreFocus) fullscreen.focus({ preventScroll:true });
  }
  function syncFullscreen() {
    if (document.fullscreenElement === frame) nativeFullscreen = true;
    else if (nativeFullscreen) {
      nativeFullscreen = false;
      setExpanded(false);
    }
  }
  async function toggleFullscreen() {
    if (dialog.classList.contains('expanded')) {
      if (document.fullscreenElement === frame) await document.exitFullscreen().catch(() => {});
      setExpanded(false);
    } else {
      setExpanded(true);
      if (!compactViewer.matches && document.fullscreenEnabled && !document.fullscreenElement) {
        await frame.requestFullscreen().catch(() => {});
      }
    }
  }
  const close = () => {
    if (closed) return;
    closed = true;
    rendering?.cancel();
    resize.disconnect();
    document.removeEventListener('fullscreenchange',syncFullscreen);
    compactViewer.removeEventListener('change',positionToolbar);
    loading?.destroy().catch(() => {});
    dialog.close();
    dialog.remove();
    window.removeEventListener('hashchange',close);
    window.removeEventListener('calvario:private-cleared',close);
    if (activeViewer === close) activeViewer = undefined;
    if (origin?.isConnected) origin.focus();
  };
  activeViewer = close;
  window.addEventListener('hashchange',close);
  window.addEventListener('calvario:private-cleared',close);
  dialog.addEventListener('close',close,{once:true});
  dialog.addEventListener('cancel',event => {
    if (!dialog.classList.contains('expanded')) return;
    event.preventDefault();
    toggleFullscreen();
  });
  document.addEventListener('fullscreenchange',syncFullscreen);
  fullscreen.onclick = toggleFullscreen;
  controlsToggle.onclick = () => showControls(dialog.classList.contains('controls-hidden'));
  dialog.querySelector('[data-close]').onclick = close;
  positionToolbar();
  compactViewer.addEventListener('change',positionToolbar);
  dialog.showModal();
  resize.observe(paper);
  function ready(busy) {
    controls.prev.disabled = busy || pageNumber <= 1;
    controls.next.disabled = busy || pageNumber >= documentPdf.numPages;
    controls.out.disabled = busy || zoom <= .5;
    controls.in.disabled = busy || zoom >= 3;
    controls.fit.disabled = busy;
  }
  async function render() {
    if (closed || !documentPdf || drawing) return;
    drawing = true;
    renderedWidth = pageWidth();
    ready(true);
    try {
      const page = await documentPdf.getPage(pageNumber);
      if (closed) return;
      const base = page.getViewport({scale:1});
      const fit = renderedWidth / base.width;
      const viewport = page.getViewport({scale:fit * zoom});
      const pixels = Math.min(devicePixelRatio || 1,2,Math.sqrt(5000000 / (viewport.width * viewport.height)));
      canvas.width = Math.floor(viewport.width * pixels);
      canvas.height = Math.floor(viewport.height * pixels);
      canvas.style.width = viewport.width + 'px';
      canvas.style.height = viewport.height + 'px';
      canvas.setAttribute('aria-label','Página ' + pageNumber + ' de ' + documentPdf.numPages);
      rendering = page.render({canvasContext:canvas.getContext('2d'),viewport,
        transform:pixels === 1 ? null : [pixels,0,0,pixels,0,0],annotationMode:0});
      await rendering.promise;
      if (closed) return;
      feedback.textContent = '';
      feedback.hidden = true;
      controls.page.textContent = pageNumber + ' / ' + documentPdf.numPages;
      paper.scrollTo(0,0);
    } catch (error) {
      if (!closed) { feedback.hidden = false; feedback.textContent = 'No se ha podido mostrar esta página. Puedes descargar la partitura.'; }
    } finally {
      drawing = false;
      if (!closed) {
        ready(false);
        if (pageWidth() !== renderedWidth) render();
      }
    }
  }
  controls.prev.onclick = () => { pageNumber--; render(); };
  controls.next.onclick = () => { pageNumber++; render(); };
  controls.out.onclick = () => { zoom = Math.max(.5,zoom - .25); render(); };
  controls.in.onclick = () => { zoom = Math.min(3,zoom + .25); render(); };
  controls.fit.onclick = () => { zoom = 1; render(); };
  controls.download.onclick = async () => {
    controls.download.disabled = true;
    try { await downloadPdf(account,file,saved); }
    catch (error) { ctx.networkFailure(error); if (!closed) ctx.toast(error.message); }
    finally { if (!closed) controls.download.disabled = false; }
  };
  (async () => {
    try {
      const blob = await scorePdf(account,file,saved);
      if (closed || ctx.state.member?.id !== account) return close();
      controls.download.disabled = false;
      library ??= import(new URL('pdf.min.mjs',assets).href).catch(error => { library = undefined; throw error; });
      const pdfjs = await library;
      if (closed) return;
      pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs',assets).href;
      const data = new Uint8Array(await blob.arrayBuffer());
      if (closed) return;
      loading = pdfjs.getDocument({data,
        standardFontDataUrl:new URL('standard_fonts/',assets).href,cMapUrl:new URL('cmaps/',assets).href,
        cMapPacked:true,wasmUrl:new URL('wasm/',assets).href,isEvalSupported:false,enableXfa:false});
      documentPdf = await loading.promise;
      await render();
    } catch (error) {
      if (closed) return;
      ctx.networkFailure(error);
      if (closed) return;
      feedback.hidden = false;
      feedback.textContent = error.message || 'No se ha podido cargar la partitura.';
      controls.page.textContent = 'No disponible';
    }
  })();
}
