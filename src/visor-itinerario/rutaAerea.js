import { distanciaMetros } from './geometria.js';

// Proyectar también muestras intermedias mantiene la línea sobre la pendiente.
const detallar = tramos => tramos.map(({ puntos }) => puntos.flatMap((punto, index) => {
  const anterior = puntos[index - 1];
  if (!anterior) return [punto];
  const pasos = Math.min(256, Math.max(1, Math.ceil(distanciaMetros(anterior, punto) / 8)));
  return Array.from({ length: pasos }, (_, paso) => anterior.map((valor, eje) =>
    valor + (punto[eje] - valor) * (paso + 1) / pasos));
}));

function distanciaAlSegmento(punto, a, b) {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const largo = x * x + y * y;
  const avance = largo ? Math.max(0, Math.min(1, ((punto.x - a.x) * x + (punto.y - a.y) * y) / largo)) : 0;
  return Math.hypot(punto.x - a.x - x * avance, punto.y - a.y - y * avance);
}

export function crearRutaAerea(map, visible, etapaActual, tramos, tema) {
  const rutaDetallada = detallar(tramos);
  const canvas = document.createElement('canvas');
  canvas.className = 'ruta-aerea';
  canvas.setAttribute('aria-hidden', 'true');
  map.getContainer().append(canvas);
  const ctx = canvas.getContext('2d');
  let trazado = [];

  function dibujar() {
    canvas.hidden = !visible();
    if (canvas.hidden || !ctx) {
      trazado = [];
      return;
    }

    const { clientWidth: width, clientHeight: height } = map.getContainer();
    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    trazado = rutaDetallada.map(tramo => tramo.map(coord => map.project(coord)));
    const curvas = trazado.map(puntos => {
      const curva = new Path2D();
      curva.moveTo(puntos[0].x, puntos[0].y);
      for (const punto of puntos.slice(1)) curva.lineTo(punto.x, punto.y);
      return curva;
    });

    const completa = new Path2D();
    curvas.forEach(curva => completa.addPath(curva));
    ctx.shadowColor = tema.acento;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = tema.borde;
    ctx.lineWidth = 7.5;
    ctx.stroke(completa);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = tema.acento;
    ctx.lineWidth = 4;
    ctx.stroke(completa);
    const seleccionada = curvas[tramos.findIndex(tramo => tramo.index === etapaActual())];
    if (seleccionada) {
      ctx.strokeStyle = tema.realce;
      ctx.lineWidth = 5;
      ctx.stroke(seleccionada);
    }
  }

  function seleccionar(punto) {
    if (!visible()) return [];
    return trazado.flatMap((tramo, index) => tramo.some((a, i) => tramo[i + 1] &&
      distanciaAlSegmento(punto, a, tramo[i + 1]) <= 10) ? [tramos[index].index] : []);
  }

  map.on('render', dibujar);
  return {
    seleccionar,
    remove() {
      map.off('render', dibujar);
      canvas.remove();
    },
  };
}
