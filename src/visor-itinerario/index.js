import { montarEscena } from './escena.js';
import { prepararRuta } from './geometria.js';
import { crearResumen, segundosResumen } from './resumen.js';

const mapaCss = new URL('../../public/maplibre/maplibre-gl.css',import.meta.url);
const visorCss = new URL('./visor.css',import.meta.url);
const temaInicial = { acento: '#d3070e', realce: '#a60006', borde: '#faf7ef', fondo: '#1c1c17' };
const iconos = {
  capas: '<path d="m2 8 10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  ampliar: '<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3"/>',
  cerrar: '<path d="M3 8h3a2 2 0 0 0 2-2V3m8 0v3a2 2 0 0 0 2 2h3M3 16h3a2 2 0 0 1 2 2v3m8 0v-3a2 2 0 0 1 2-2h3"/>',
  mas: '<path d="M5 12h14M12 5v14"/>',
  menos: '<path d="M5 12h14"/>',
  centrar: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  rayo: '<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  pausa: '<path d="M9 5v14m6-14v14"/>',
};
const icono = nombre => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconos[nombre]}</svg>`;
const htmlMapa = `
  <section class="map-panel" aria-label="Mapa del itinerario">
    <div class="map-viewport">
      <div class="map-surface"></div>
      <div class="map-shade" aria-hidden="true"></div>
      <div class="map-caption">${icono('capas')} <span>Mapa 3D</span></div>
      <div class="basemap-switch" role="group" aria-label="Estilo del mapa" hidden>
        <button type="button" data-fondo="aereo" disabled></button>
        <button type="button" data-fondo="ilustrado" disabled></button>
      </div>
      <div class="map-error" role="status">Cargando el mapa…</div>
      <div class="map-tools">
        <button type="button" data-accion="ampliar" aria-label="Ampliar a pantalla completa" aria-pressed="false" disabled>${icono('ampliar')}</button>
        <button type="button" data-accion="vista" class="map-view" aria-label="Cambiar a vista 2D" disabled>2D</button>
        <div class="map-zoom">
          <button type="button" data-accion="mas" aria-label="Acercar mapa" disabled>${icono('mas')}</button>
          <button type="button" data-accion="menos" aria-label="Alejar mapa" disabled>${icono('menos')}</button>
        </div>
        <button type="button" data-accion="centrar" aria-label="Recentrar todo el recorrido" disabled>${icono('centrar')}</button>
      </div>
      <div class="map-legend"><i></i><span>Itinerario</span></div>
      <div class="fullscreen-playback" role="group" aria-label="Reproducción">
        <slot name="controles"></slot>
        <button type="button" class="summary-button" aria-pressed="false" disabled>${icono('rayo')}<span>Resumen · ${segundosResumen} s</span></button>
      </div>
      <div class="map-credits"></div>
    </div>
  </section>`;

function mostrarCreditos(contenedor, creditos = []) {
  contenedor.replaceChildren(...creditos.map(({ nombre, url }) => {
    let href;
    try { href = new URL(url, document.baseURI); } catch { /* Solo se muestra el texto. */ }
    const enlace = url && ['http:', 'https:'].includes(href?.protocol);
    const nodo = document.createElement(enlace ? 'a' : 'span');
    nodo.textContent = nombre;
    if (enlace) {
      nodo.href = href.href;
      nodo.target = '_blank';
      nodo.rel = 'noreferrer';
    }
    return nodo;
  }));
}

export class VisorItinerario extends HTMLElement {
  #trazado;
  #etapas = [];
  #config = {};
  #tema = temaInicial;
  #reproduccion;
  #escena;
  #ruta;
  #pendiente = false;
  #cargado = false;
  #controles;
  #vista;
  #pantalla;
  #bloqueados = [];
  #contenido;
  #estilos;
  #estadoResumen = 'inactivo';
  #etapaActiva;
  #resumen = crearResumen(({ estado, progreso }) => this.#mostrarResumen(estado, progreso));

  constructor() {
    super();
    const raiz = this.attachShadow({ mode: 'open' });
    const enlaces = [mapaCss, visorCss].map(url => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      return link;
    });
    this.#estilos = Promise.all(enlaces.map(link => new Promise(resolve => {
      link.onload = () => resolve(true);
      link.onerror = () => resolve(false);
    })));
    this.#contenido = document.createElement('div');
    raiz.append(...enlaces, this.#contenido);
  }

  connectedCallback() {
    for (const propiedad of ['trazado', 'etapas', 'configMapa', 'tema', 'reproduccion']) {
      if (!Object.hasOwn(this, propiedad)) continue;
      const valor = this[propiedad];
      delete this[propiedad];
      this[propiedad] = valor;
    }
    this.#programar();
  }

  disconnectedCallback() {
    this.#limpiar();
    this.#contenido.replaceChildren();
    this.#ruta = undefined;
  }

  get trazado() { return this.#trazado; }
  set trazado(valor) { this.#trazado = valor; this.#programar(); }
  get etapas() { return this.#etapas; }
  set etapas(valor) {
    this.#etapas = (valor ?? []).map(etapa => typeof etapa === 'string' ? { nombre: etapa } : etapa);
    this.#programar();
  }
  get configMapa() { return this.#config; }
  set configMapa(valor) { this.#config = valor ?? {}; this.#programar(); }
  get tema() { return this.#tema; }
  set tema(valor) { this.#tema = { ...temaInicial, ...valor }; this.#programar(); }
  set reproduccion(valor) {
    this.#reproduccion = valor;
    if (this.#estadoResumen === 'inactivo') this.#actualizarNormal();
  }

  alternarResumen() {
    if (this.#cargado) this.#resumen.alternar();
  }

  cancelarResumen() {
    this.#resumen.cancelar();
  }

  #programar() {
    if (!this.isConnected || this.#pendiente) return;
    this.#pendiente = true;
    queueMicrotask(() => {
      this.#pendiente = false;
      if (this.isConnected) this.#montar();
    });
  }

  #limpiar() {
    this.#controles?.abort();
    this.#controles = undefined;
    this.#resumen.cancelar(false);
    this.#estadoResumen = 'inactivo';
    this.#etapaActiva = undefined;
    this.#cargado = false;
    this.#salirPantalla();
    this.#escena?.remove();
    this.#escena = undefined;
    this.#vista = undefined;
  }

  #montar() {
    const resumenAnterior = this.#estadoResumen;
    this.#limpiar();
    this.#ruta = prepararRuta(this.#trazado, this.#etapas);
    const controles = this.#controles = new AbortController();
    const { signal } = controles;
    this.#contenido.style.setProperty('--visor-fondo', this.#tema.fondo);
    this.#contenido.innerHTML = this.#ruta ? htmlMapa : '';
    if (this.#etapas.length && (!this.#ruta || !this.hasAttribute('ocultar-lista'))) this.#crearLista();
    if (resumenAnterior !== 'inactivo') this.#emitir('resumencambio', { estado: 'inactivo', progreso: 0 });
    if (!this.#ruta) return;

    const q = selector => this.#contenido.querySelector(selector);
    const panel = q('.map-viewport');
    const boton = q('[data-accion="ampliar"]');
    this.#vista = { panel, boton };
    const mensaje = q('.map-error');
    const botones = [...panel.querySelectorAll('button')];
    const pantalla = q('.map-panel');
    const listaFondos = q('.basemap-switch');
    const aereo = this.#config.aereo;
    const ilustrado = this.#config.ilustrado;
    const creditos = q('.map-credits');
    let estilo = Boolean(aereo && aereo.inicial !== false);
    pantalla.classList.toggle('map-aerial', estilo);
    if (this.#config.leyenda) q('.map-legend span').textContent = this.#config.leyenda;
    mostrarCreditos(creditos, (estilo ? aereo : ilustrado)?.creditos);

    for (const control of listaFondos.children) {
      const esAereo = control.dataset.fondo === 'aereo';
      control.textContent = esAereo ? aereo?.etiqueta ?? 'Aéreo' : ilustrado?.etiqueta ?? 'Ilustrado';
      control.setAttribute('aria-pressed',String(estilo === esAereo));
      control.addEventListener('click', () => {
        estilo = esAereo;
        this.#escena.fondo(estilo);
        pantalla.classList.toggle('map-aerial', estilo);
        for (const otro of listaFondos.children) otro.setAttribute('aria-pressed', String(otro === control));
        mostrarCreditos(creditos, (estilo ? aereo : ilustrado)?.creditos);
      }, { signal });
    }
    listaFondos.hidden = !aereo;
    q('.summary-button').addEventListener('click', () => this.alternarResumen(), { signal });
    boton.addEventListener('click', () => this.#alternarPantalla(), { signal });
    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement === this) this.#cambiarPantalla('nativa');
      else if (this.#pantalla === 'nativa') this.#cambiarPantalla(null);
    }, { signal });
    panel.addEventListener('keydown', evento => this.#teclasPantalla(evento), { signal });
    q('[data-accion="vista"]').addEventListener('click', evento => {
      const en3D = this.#escena.vista();
      evento.currentTarget.textContent = en3D ? '2D' : '3D';
      evento.currentTarget.setAttribute('aria-label', en3D ? 'Cambiar a vista 2D' : 'Cambiar a vista 3D');
      q('.map-caption span').textContent = en3D ? 'Mapa 3D' : 'Mapa 2D';
    }, { signal });
    q('[data-accion="mas"]').addEventListener('click', () => this.#escena.zoom(1), { signal });
    q('[data-accion="menos"]').addEventListener('click', () => this.#escena.zoom(-1), { signal });
    q('[data-accion="centrar"]').addEventListener('click', () => this.#escena.centrar(), { signal });

    function error(texto) {
      mensaje.textContent = texto;
      mensaje.hidden = !texto;
      botones.forEach(control => { control.disabled = Boolean(texto); });
    }

    this.#estilos.then(estilos => {
      if (signal.aborted) return;
      if (!estilos.every(Boolean)) {
        error('No se pudieron cargar los estilos del mapa.');
        return;
      }
      try {
        this.#escena = montarEscena(q('.map-surface'), {
          config: this.#config, ruta: this.#ruta, tema: this.#tema, aereoInicial: estilo,
          seleccionar: index => this.#seleccionar(index),
          alCargar: () => {
            this.#cargado = true;
            error('');
            this.#emitir('visorlisto');
          },
          alError: fallo => {
            this.#cargado = !fallo;
            if (fallo) this.cancelarResumen();
            error(fallo ? 'Se perdió la conexión con WebGL.' : '');
          },
        });
        const salida = this.#ruta.marcas.find(marca => marca.distancia === 0);
        this.#actualizarNormal(this.#reproduccion ?? {
          activo: salida?.index ?? -1,
          camara: { coord: this.#ruta.posicionEn(0), inmediata: true },
        });
      } catch {
        error('No se pudo iniciar el mapa. Comprueba que WebGL está disponible.');
      }
    });
  }

  #crearLista() {
    const lista = document.createElement('ol');
    lista.className = 'calles';
    lista.setAttribute('aria-label', 'Calles y etapas del itinerario');
    this.#etapas.forEach(({ nombre }, index) => {
      const fila = document.createElement('li');
      if (this.#ruta?.marcas.some(marca => marca.index === index)) {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.dataset.etapa = index;
        boton.textContent = nombre;
        boton.onclick = () => this.#seleccionar(index);
        fila.append(boton);
      } else {
        fila.textContent = nombre;
      }
      lista.append(fila);
    });
    this.#contenido.append(lista);
  }

  #seleccionar(index) {
    const marca = this.#ruta.marcas.find(item => item.index === index);
    if (!marca) return;
    this.cancelarResumen();
    this.#actualizarNormal({ activo: index, posicion: marca.coord, camara: { coord: marca.coord } });
    this.#emitir('etapaseleccionada', { index, etapa: this.#etapas[index], coord: marca.coord });
  }

  #actualizarNormal(estado = this.#reproduccion) {
    if (!this.#escena) return;
    const activo = estado?.activo ?? this.#ruta.etapaEn(0);
    this.#marcarEtapa(activo);
    this.#escena.actualizar({
      activo, posicion: this.#ruta.posicionEn(0), enMarcha: false, progreso: 0, fase: 0, ...estado,
    });
  }

  #marcarEtapa(index) {
    if (this.#etapaActiva === index) return;
    this.#etapaActiva = index;
    this.#contenido.querySelector('.calles button[aria-current]')?.removeAttribute('aria-current');
    this.#contenido.querySelector('.calles button[data-etapa="' + index + '"]')?.setAttribute('aria-current', 'step');
  }

  #mostrarResumen(estado, progreso) {
    const cambio = this.#estadoResumen !== estado;
    this.#estadoResumen = estado;
    const enMarcha = estado === 'reproduciendo';
    if (cambio) {
      const boton = this.#contenido.querySelector('.summary-button');
      boton.setAttribute('aria-pressed', String(enMarcha));
      boton.firstElementChild.outerHTML = icono(enMarcha ? 'pausa' : 'rayo');
      boton.lastElementChild.textContent = enMarcha ? 'Pausar resumen'
        : estado === 'pausado' ? 'Reanudar resumen' : `Resumen · ${segundosResumen} s`;
    }
    if (estado === 'inactivo') {
      this.#actualizarNormal();
      this.#emitir('resumencambio', { estado, progreso });
      return;
    }
    const { posicionEn, etapaEn, marcas, distancia } = this.#ruta;
    const posicion = posicionEn(progreso);
    const activo = etapaEn(progreso);
    this.#marcarEtapa(activo);
    const indice = marcas.findIndex(marca => marca.index === activo);
    const inicio = marcas[indice]?.distancia ?? 0;
    const fin = marcas[indice + 1]?.distancia ?? distancia;
    const fase = fin > inicio ? (distancia * progreso - inicio) / (fin - inicio) : 0;
    this.#escena.actualizar({
      activo, posicion, enMarcha, resumen: true, progreso, fase,
      completado: estado === 'completado' || estado === 'pausado',
      trayecto: { duracion: 100, posicionEn: avance => posicionEn(avance / 100) },
    });
    this.#emitir('resumencambio', { estado, progreso, posicion, activo });
  }

  #emitir(nombre, detail) {
    this.dispatchEvent(new CustomEvent(nombre, { detail, bubbles: true, composed: true }));
  }

  async #alternarPantalla() {
    if (this.#pantalla) {
      this.#salirPantalla();
      return;
    }
    const vista = this.#vista;
    try {
      if (document.fullscreenEnabled && this.requestFullscreen) {
        await this.requestFullscreen();
        return;
      }
    } catch { /* El visor puede estar dentro de un marco. */ }
    if (this.isConnected && this.#vista === vista) this.#cambiarPantalla('ampliada');
  }

  #salirPantalla() {
    if (!this.#pantalla) return;
    if (document.fullscreenElement === this) document.exitFullscreen().catch(() => {});
    this.#cambiarPantalla(null);
  }

  #cambiarPantalla(modo) {
    if (this.#pantalla === modo) return;
    this.#pantalla = modo;
    this.toggleAttribute('data-pantalla-ampliada', modo === 'ampliada');
    const { panel, boton } = this.#vista;
    panel.classList.toggle('map-fullscreen', Boolean(modo));
    panel.setAttribute('role', modo ? 'dialog' : 'group');
    if (modo) panel.setAttribute('aria-modal', 'true');
    else panel.removeAttribute('aria-modal');
    panel.setAttribute('aria-label', 'Mapa del itinerario');
    boton.setAttribute('aria-pressed', String(Boolean(modo)));
    boton.setAttribute('aria-label', modo ? 'Salir de pantalla completa' : 'Ampliar a pantalla completa');
    boton.innerHTML = icono(modo ? 'cerrar' : 'ampliar');
    if (modo === 'ampliada') {
      for (let rama = this; rama.parentNode && rama !== document.body;) {
        for (const hermano of rama.parentNode.children) {
          if (hermano === rama || !(hermano instanceof HTMLElement) || hermano.inert) continue;
          hermano.inert = true;
          this.#bloqueados.push(hermano);
        }
        rama = rama.parentElement ?? rama.parentNode.host;
      }
    } else {
      this.#bloqueados.forEach(hermano => { hermano.inert = false; });
      this.#bloqueados = [];
    }
    boton.focus({ preventScroll: true });
  }

  #teclasPantalla(evento) {
    if (this.#pantalla !== 'ampliada') return;
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.#salirPantalla();
    }
    if (evento.key !== 'Tab') return;
    const selector = 'button:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]';
    const controles = [...this.#vista.panel.querySelectorAll(`${selector}, slot`)].flatMap(nodo =>
      nodo instanceof HTMLSlotElement ? nodo.assignedElements().flatMap(elemento =>
        elemento.matches(selector) ? [elemento] : [...elemento.querySelectorAll(selector)]) : [nodo],
    ).filter(nodo => nodo.tabIndex >= 0 && nodo.getClientRects().length);
    const destino = evento.shiftKey ? controles[0] : controles.at(-1);
    if (evento.composedPath()[0] !== destino) return;
    evento.preventDefault();
    (evento.shiftKey ? controles.at(-1) : controles[0])?.focus();
  }
}

if (!customElements.get('visor-itinerario')) customElements.define('visor-itinerario', VisorItinerario);
export { segundosResumen };
