import { LngLat, Map, Marker, setWorkerUrl } from '../../public/maplibre/maplibre-gl.mjs';
import { fundirCamaras, margenesCentrados, planoCinematico, suavizar } from './camaraCinematica.js';
import { cambiarCapas, capaProyectada, edificiosAereos, estiloMapa, rutaActiva, rutaPulsable } from './mapa.js';
import { crearRutaAerea } from './rutaAerea.js';

setWorkerUrl(new URL('../../public/maplibre/maplibre-gl-worker.mjs',import.meta.url).href);

function crearPin(marca, seleccionar) {
  const boton = document.createElement('button');
  boton.className = 'pin';
  boton.type = 'button';
  boton.setAttribute('aria-label', marca.nombre);
  const numero = document.createElement('span');
  numero.className = 'pin-number';
  numero.textContent = String(marca.index + 1).padStart(2, '0');
  const etiqueta = document.createElement('span');
  etiqueta.className = 'pin-label';
  etiqueta.textContent = marca.nombre;
  boton.append(numero, etiqueta);
  boton.onclick = evento => {
    evento.stopPropagation();
    seleccionar(marca.index);
  };
  return new Marker({ element: boton, anchor: 'center' }).setLngLat(marca.coord);
}

export function montarEscena(contenedor, { config, ruta, tema, aereoInicial, seleccionar, alCargar, alError }) {
  const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  const { bearing = 54, pitch = 55, zoomMax = 19, limites } = config;
  let aereo = aereoInicial;
  let en3D = true;
  let listo = false;
  let seguimiento = true;
  let playback;
  let entrada;
  let ultimoActivo;
  let ultimoMovimiento;
  let ultimaCamara;
  let encuadre;
  let capaAerea;
  const [suroeste, noreste] = ruta.limites;
  const center = suroeste.map((valor, i) => (valor + noreste[i]) / 2);
  const map = new Map({
    container: contenedor, style: estiloMapa(config, aereo, ruta.tramos, tema),
    center, zoom: Math.min(16, zoomMax), pitch, bearing, maxZoom: zoomMax,
    maxBounds: limites, attributionControl: false, trackResize: false,
  });
  const pins = ruta.marcas.map(marca => ({ marca, pin: crearPin(marca, seleccionar) }));
  const marcador = document.createElement('div');
  marcador.className = 'band-marker';
  marcador.setAttribute('aria-hidden', 'true');
  marcador.hidden = true;
  const banda = new Marker({ element: marcador }).setLngLat(ruta.posicionEn(0));
  const alturaAerea = config.aereo?.edificios?.paint?.['fill-extrusion-opacity'];
  const resize = new ResizeObserver(() => map.resize());
  resize.observe(contenedor);

  function general() {
    const ancho = contenedor.clientWidth;
    const alto = contenedor.clientHeight;
    const clave = `${ancho}:${alto}:${en3D}`;
    if (encuadre?.clave === clave) return encuadre.plano;
    const orientacion = en3D ? bearing : 0;
    const vista = ancho > 0 && alto > 0 && map.cameraForBounds(ruta.limites, {
      bearing: orientacion, padding: Math.min(64, ancho * 0.13, alto * 0.13),
      maxZoom: Math.min(16.6, zoomMax),
    });
    const plano = {
      center: vista ? LngLat.convert(vista.center).toArray() : center,
      zoom: vista ? vista.zoom - (en3D ? 0.3 : 0) : Math.min(16, zoomMax),
      pitch: en3D ? pitch : 0, bearing: orientacion, padding: margenesCentrados, maxZoom: zoomMax,
    };
    encuadre = { clave, plano };
    return plano;
  }

  function enfocar(camara) {
    const destino = camara.overview ? general() : {
      center: camara.coord, zoom: Math.min(17.4, zoomMax), pitch: en3D ? pitch : 0, padding: margenesCentrados,
    };
    if (camara.inmediata || movimientoReducido.matches) map.jumpTo(destino);
    else map.easeTo({ ...destino, duration: 900 });
  }

  function actualizar(estado) {
    playback = estado;
    if (!listo) return;
    const { activo, posicion, enMarcha, resumen, completado, progreso, camara, trayecto, fase } = estado;
    if (activo !== ultimoActivo) {
      map.setFilter(rutaActiva, ['==', ['get', 'index'], activo >= 0 ? activo : -2]);
      ultimoActivo = activo;
    }
    if (enMarcha !== ultimoMovimiento) {
      map.setPixelRatio(enMarcha ? Math.min(devicePixelRatio, 1.35) : devicePixelRatio);
      if (alturaAerea !== undefined) {
        map.setPaintProperty(edificiosAereos, 'fill-extrusion-opacity-transition', { duration: 0 });
        map.setPaintProperty(edificiosAereos, 'fill-extrusion-opacity', enMarcha ? 1 : alturaAerea);
      }
      ultimoMovimiento = enMarcha;
    }
    const opacidad = enMarcha ? (activo === 0 ? 1 : suavizar(fase / 0.19)) * (1 - suavizar((fase - 0.55) / 0.34)) : 1;
    for (const { marca, pin } of pins) {
      const boton = pin.getElement();
      const elegida = marca.index === activo;
      boton.hidden = !elegida && (enMarcha || marca.referencia === false);
      boton.setAttribute('aria-pressed', String(elegida));
      boton.style.setProperty('--pin-opacity', elegida ? opacidad : 1);
      const atenuado = elegida && opacidad < 0.05 && boton.getRootNode().activeElement !== boton;
      boton.toggleAttribute('data-faded', atenuado);
      boton.setAttribute('aria-hidden', String(atenuado));
      boton.tabIndex = atenuado ? -1 : 0;
    }
    banda.setLngLat(posicion);
    marcador.hidden = !enMarcha;
    if (camara && camara !== ultimaCamara) enfocar(camara);
    ultimaCamara = camara;

    const guiar = (enMarcha || completado) && seguimiento;
    if (!enMarcha) {
      if (!completado) entrada = undefined;
      seguimiento = true;
    }
    if (!guiar) return;
    const vista = general();
    if (movimientoReducido.matches) {
      if (!entrada?.reducido) map.jumpTo(vista);
      entrada = { reducido: true };
      return;
    }
    const ahora = performance.now();
    const ancho = contenedor.clientWidth;
    const alto = contenedor.clientHeight;
    if (!entrada || entrada.reducido || entrada.resumen !== resumen) {
      entrada = {
        resumen, instante: ahora,
        desde: { center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(),
          pitch: map.getPitch(), padding: map.getPadding() },
      };
    }
    const plano = planoCinematico(progreso, vista, { ancho, alto, resumen, itinerario: trayecto });
    const mezcla = resumen || completado ? 1 : suavizar((ahora - entrada.instante) / 850);
    map.jumpTo(mezcla === 1 ? plano : fundirCamaras(entrada.desde, plano, mezcla));
  }

  function visibilidad() {
    cambiarCapas(map, config, aereo, en3D);
    if (playback?.enMarcha && seguimiento) actualizar(playback);
    else map.easeTo({ pitch: en3D ? pitch : 0, bearing: en3D ? bearing : 0,
      duration: movimientoReducido.matches ? 0 : 650 });
  }

  const proyeccion = () => capaProyectada(config, aereo, en3D);
  map.once('load', () => {
    listo = true;
    if (!playback?.camara?.inmediata) map.jumpTo(general());
    for (const { pin } of pins) pin.addTo(map);
    banda.addTo(map);
    if (config.aereo?.relieve) capaAerea = crearRutaAerea(map, proyeccion, () => playback?.activo, ruta.tramos, tema);
    if (playback) actualizar(playback);
    alCargar();
  });
  function tramosPulsables(punto) {
    if (!listo || !pins.length) return [];
    const indices = proyeccion() ? capaAerea.seleccionar(punto)
      : map.queryRenderedFeatures(punto, { layers: [rutaPulsable] }).map(feature => feature.properties.index);
    return indices.filter(index => index >= 0);
  }
  map.on('click', evento => {
    const indices = tramosPulsables(evento.point);
    const activo = playback?.activo ?? 0;
    const index = indices.reduce((mejor, i) => Math.abs(i - activo) < Math.abs(mejor - activo) ? i : mejor, indices[0]);
    if (index !== undefined) seleccionar(index);
  });
  map.on('mousemove', evento => { map.getCanvas().style.cursor = tramosPulsables(evento.point).length ? 'pointer' : ''; });
  for (const gesto of ['dragstart', 'zoomstart', 'rotatestart', 'pitchstart']) {
    map.on(gesto, evento => {
      if (playback?.enMarcha && evento.originalEvent) seguimiento = false;
    });
  }
  map.on('webglcontextlost', () => alError(true));
  map.on('webglcontextrestored', () => alError(false));
  movimientoReducido.addEventListener('change', cambiarMovimiento);
  function cambiarMovimiento() {
    if (playback?.enMarcha) actualizar(playback);
  }

  return {
    actualizar,
    vista() {
      en3D = !en3D;
      visibilidad();
      return en3D;
    },
    fondo(esAereo) {
      if (aereo === esAereo) return;
      aereo = esAereo;
      visibilidad();
    },
    zoom(delta) {
      if (playback?.enMarcha) seguimiento = false;
      map.zoomTo(map.getZoom() + delta, { duration: movimientoReducido.matches ? 0 : 250 });
    },
    centrar() {
      if (playback?.enMarcha) {
        seguimiento = !seguimiento;
        if (seguimiento) {
          actualizar(playback);
          return;
        }
      }
      enfocar({ overview: true });
    },
    remove() {
      listo = false;
      resize.disconnect();
      movimientoReducido.removeEventListener('change', cambiarMovimiento);
      for (const { pin } of pins) pin.remove();
      banda.remove();
      capaAerea?.remove();
      map.remove();
    },
  };
}
