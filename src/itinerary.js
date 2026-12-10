export const itineraryFileLimit = 1024 * 1024;
const pointLimit = 5000;
const stageLimit = 100;

export function normalizeItinerary(value) {
  const source = value?.trazado ?? value;
  const feature = source?.type === 'FeatureCollection' && source.features?.length === 1 ? source.features[0] : source;
  const geometry = feature?.type === 'Feature' ? feature.geometry : feature;
  const points = geometry?.coordinates;
  if (geometry?.type !== 'LineString' || !Array.isArray(points) || points.length < 2 || points.length > pointLimit) {
    throw new Error('El GeoJSON debe incluir una sola línea (LineString) de 2 a ' + pointLimit + ' puntos.');
  }
  const coordinates = points.map(point => {
    if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) ||
      Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) {
      throw new Error('Usa coordenadas WGS84 en orden longitud, latitud.');
    }
    return [point[0],point[1]];
  });
  const [lon,lat] = coordinates[0];
  if (!coordinates.some(([x,y]) => y !== lat || Math.abs(x - lon) % 360 !== 0)) {
    throw new Error('El itinerario debe recorrer una distancia mayor que cero.');
  }

  const stages = value?.etapas ?? feature?.properties?.etapas ?? [];
  if (!Array.isArray(stages) || stages.length > stageLimit) {
    throw new Error('El itinerario permite hasta ' + stageLimit + ' etapas.');
  }
  const etapas = stages.map(stage => {
    const name = typeof stage === 'string' ? stage : stage?.nombre;
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 120) {
      throw new Error('Cada etapa necesita un nombre de hasta 120 caracteres.');
    }
    const { vertice, fraccion } = stage ?? {};
    if ((vertice !== undefined && (!Number.isInteger(vertice) || vertice < 0 || vertice >= coordinates.length)) ||
      (fraccion !== undefined && (!Number.isFinite(fraccion) || fraccion < 0 || fraccion > 1)) ||
      (vertice !== undefined && fraccion !== undefined)) {
      throw new Error('Una etapa puede indicar un vértice válido o una fracción entre 0 y 1.');
    }
    return { nombre:name.trim(), ...(vertice === undefined ? {} : { vertice }), ...(fraccion === undefined ? {} : { fraccion }) };
  });
  return { trazado:{ type:'LineString',coordinates }, etapas };
}
