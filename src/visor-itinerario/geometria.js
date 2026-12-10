const rad = Math.PI / 180;
const ajustarLongitud = delta => delta - 360 * Math.round(delta / 360);

export function distanciaMetros([lon, lat], [otraLon, otraLat]) {
  const arco = Math.sin((otraLat - lat) * rad / 2) ** 2
    + Math.cos(lat * rad) * Math.cos(otraLat * rad) * Math.sin(ajustarLongitud(otraLon - lon) * rad / 2) ** 2;
  return 12742017.6 * Math.asin(Math.sqrt(Math.min(1, arco)));
}

export function medir(puntos) {
  let distancia = 0;
  const acumuladas = puntos.map((punto, i) => {
    if (i) distancia += distanciaMetros(puntos[i - 1], punto);
    return distancia;
  });
  return { puntos, acumuladas, distancia };
}

function indiceDesde(acumuladas, objetivo) {
  let inicio = 0;
  let fin = acumuladas.length;
  while (inicio < fin) {
    const centro = (inicio + fin) >>> 1;
    if (acumuladas[centro] < objetivo) inicio = centro + 1;
    else fin = centro;
  }
  return inicio;
}

export function coordenada({ puntos, acumuladas, distancia }, objetivo) {
  if (objetivo <= 0) return puntos[0];
  if (objetivo >= distancia) return puntos.at(-1);
  const i = indiceDesde(acumuladas, objetivo);
  const proporcion = (objetivo - acumuladas[i - 1]) / (acumuladas[i] - acumuladas[i - 1]);
  return puntos[i - 1].map((valor, eje) => valor + (puntos[i][eje] - valor) * proporcion);
}

function puntosValidos(trazado) {
  const geometria = trazado?.type === 'Feature' ? trazado.geometry : trazado;
  const coords = geometria?.coordinates;
  if (geometria?.type !== 'LineString' || !Array.isArray(coords) || coords.length < 2) return null;
  if (!coords.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])
    && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90)) return null;

  let anterior = coords[0][0];
  let desplazamiento = 0;
  return coords.map(([lon, lat]) => {
    desplazamiento -= 360 * Math.round((lon - anterior) / 360);
    anterior = lon;
    return [lon + desplazamiento, lat];
  });
}

export function prepararRuta(trazado, etapas) {
  const puntos = puntosValidos(trazado);
  if (!puntos) return null;
  const medida = medir(puntos);
  if (!medida.distancia) return null;

  const marcas = etapas.map((etapa, index) => {
    const proporcion = etapa.fraccion;
    const distancia = Number.isFinite(proporcion) && proporcion >= 0 && proporcion <= 1
      ? proporcion * medida.distancia
      : Number.isInteger(etapa.vertice) ? medida.acumuladas[etapa.vertice] : undefined;
    return distancia === undefined ? null
      : { ...etapa, index, distancia, coord: coordenada(medida, distancia) };
  }).filter(Boolean).sort((a, b) => a.distancia - b.distancia);

  const cortes = [{ distancia: 0, index: -1 }, ...marcas, { distancia: medida.distancia }];
  const tramos = [];
  for (let i = 1; i < cortes.length; i++) {
    const { distancia: inicio, index } = cortes[i - 1];
    const fin = cortes[i].distancia;
    if (fin <= inicio) continue;
    const primerVertice = indiceDesde(medida.acumuladas, inicio);
    const desde = medida.acumuladas[primerVertice] === inicio ? primerVertice + 1 : primerVertice;
    const intermedios = puntos.slice(desde, indiceDesde(medida.acumuladas, fin));
    tramos.push({ index, puntos: [coordenada(medida, inicio), ...intermedios, coordenada(medida, fin)] });
  }

  const limites = [[Infinity, Infinity], [-Infinity, -Infinity]];
  for (const [lon, lat] of puntos) {
    limites[0][0] = Math.min(limites[0][0], lon);
    limites[0][1] = Math.min(limites[0][1], lat);
    limites[1][0] = Math.max(limites[1][0], lon);
    limites[1][1] = Math.max(limites[1][1], lat);
  }

  return {
    marcas, limites, tramos, distancia: medida.distancia,
    posicionEn: fraccion => coordenada(medida, fraccion * medida.distancia),
    etapaEn: fraccion => marcas.findLast(marca => marca.distancia <= fraccion * medida.distancia)?.index ?? -1,
  };
}
