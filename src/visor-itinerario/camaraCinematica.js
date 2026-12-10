export const margenesCentrados = { top: 0, right: 0, bottom: 0, left: 0 };

export function suavizar(t) {
  const valor = Math.max(0, Math.min(1, t));
  return valor * valor * (3 - 2 * valor);
}

function avanceOrbita(progreso, rampa) {
  const recorrido = 1 - rampa;
  if (progreso < rampa) return progreso ** 2 / (2 * rampa * recorrido);
  if (progreso > 1 - rampa) return 1 - (1 - progreso) ** 2 / (2 * rampa * recorrido);
  return (progreso - rampa / 2) / recorrido;
}

function centroSobreRuta(minuto, { duracion, posicionEn }) {
  const posicion = posicionEn(minuto);
  const margen = Math.min(2.5, minuto, duracion - minuto);
  if (margen === 0) return posicion;

  // Suaviza los giros con posiciones cercanas a la banda en el mismo trazado.
  const anterior = posicionEn(minuto - margen);
  const siguiente = posicionEn(minuto + margen);
  return posicion.map((valor, eje) => (anterior[eje] + 2 * valor + siguiente[eje]) / 4);
}

function margenesDelPlano(progreso, orientacion, inclinacion, ancho, alto, { duracion, posicionEn }) {
  const minuto = progreso * duracion;
  const anterior = posicionEn(Math.max(0, minuto - 9));
  const siguiente = posicionEn(Math.min(duracion, minuto + 9));
  const este = (siguiente[0] - anterior[0]) * Math.cos(anterior[1] * Math.PI / 180) * 111195;
  const norte = (siguiente[1] - anterior[1]) * 111195;
  const angulo = orientacion * Math.PI / 180;
  const horizontal = este * Math.cos(angulo) - norte * Math.sin(angulo);
  const vertical = -(este * Math.sin(angulo) + norte * Math.cos(angulo)) * Math.cos(inclinacion * Math.PI / 180);
  // El margen de 28 m amortigua el cambio de encuadre cuando la banda se detiene.
  const modulo = Math.hypot(horizontal, vertical, 28);
  const paseo = suavizar(progreso / 0.11) * suavizar((1 - progreso) / 0.11);
  const x = (-0.08 * (1 - paseo) - 0.17 * horizontal / modulo * paseo) * ancho;
  const y = (0.12 * (1 - paseo) + (0.08 - 0.14 * vertical / modulo) * paseo) * alto;
  return { left: Math.max(0, 2 * x), right: Math.max(0, -2 * x), top: Math.max(0, 2 * y), bottom: Math.max(0, -2 * y) };
}

export function planoCinematico(progreso, general, { ancho, alto, resumen, itinerario }) {
  const estrecho = ancho < 610;
  const center = centroSobreRuta(progreso * itinerario.duracion, itinerario);
  if (resumen) {
    const amplitud = suavizar(2 * Math.min(progreso, 1 - progreso));
    const zoomCercano = Math.min(general.maxZoom, estrecho ? 18.1 : 18.65);
    const pitch = general.pitch ? general.pitch + 3 - 8 * amplitud : 0;
    const bearing = general.pitch ? general.bearing + 31 * amplitud : 0;
    return {
      center,
      zoom: zoomCercano + (Math.min(general.zoom + 0.12, zoomCercano - 0.45) - zoomCercano) * amplitud,
      pitch,
      bearing,
      padding: margenesDelPlano(progreso, bearing, pitch, ancho, alto, itinerario),
    };
  }

  const apertura = suavizar(progreso / 0.095) * (1 - suavizar((progreso - 0.125) / 0.14));
  const cierre = suavizar((progreso - 0.76) / 0.24);
  const acercamiento = apertura + cierre;
  const baseZoom = -0.29 * suavizar(progreso / 0.27);
  const zoomDetalle = estrecho ? 0.98 : 1.23;
  const pitch = general.pitch ? general.pitch - 6 * suavizar(progreso / 0.27) + 10 * acercamiento : 0;
  const bearing = general.pitch ? general.bearing + 360 * avanceOrbita(progreso, 0.17) : 0;
  return {
    center,
    bearing,
    zoom: general.zoom + baseZoom + acercamiento * zoomDetalle,
    pitch,
    padding: margenesDelPlano(progreso, bearing, pitch, ancho, alto, itinerario),
  };
}

export function fundirCamaras(desde, hasta, peso) {
  const giro = ((hasta.bearing - desde.bearing + 540) % 360) - 180;
  return {
    center: desde.center.map((valor, eje) => valor + (hasta.center[eje] - valor) * peso),
    bearing: desde.bearing + giro * peso,
    zoom: desde.zoom + (hasta.zoom - desde.zoom) * peso,
    pitch: desde.pitch + (hasta.pitch - desde.pitch) * peso,
    padding: Object.fromEntries(Object.entries(hasta.padding)
      .map(([lado, valor]) => [lado, desde.padding[lado] + (valor - desde.padding[lado]) * peso])),
  };
}
