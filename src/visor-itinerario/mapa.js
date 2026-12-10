export const rutaPulsable = 'visor-ruta-tramo';
export const edificiosAereos = 'visor-edificios';
const ortofoto = 'visor-ortofoto';
const relieve = 'visor-relieve';
const fuenteRuta = 'visor-ruta';
const capasRuta = ['visor-ruta-halo', 'visor-ruta-borde', 'visor-ruta-visible', 'visor-ruta-activa'];
export const rutaActiva = capasRuta[3];

export function capaProyectada(config, aereo, en3D) {
  return Boolean(aereo && en3D && config.aereo?.relieve);
}

function terreno(config, aereo, en3D) {
  return capaProyectada(config, aereo, en3D)
    ? { source: relieve, exaggeration: config.aereo.exageracion ?? 1 } : null;
}

function visibilidades(config, aereo, en3D) {
  const { capas3D = [], ocultarEnAereo = [] } = config.ilustrado ?? {};
  const items = new Map(capas3D.map(id => [id, en3D]));
  for (const id of ocultarEnAereo) items.set(id, !aereo && (!capas3D.includes(id) || en3D));
  items.set(ortofoto, aereo);
  items.set(edificiosAereos, aereo && en3D);
  for (const id of capasRuta) items.set(id, !capaProyectada(config, aereo, en3D));
  return items;
}

export function cambiarCapas(map, config, aereo, en3D) {
  for (const [id, visible] of visibilidades(config, aereo, en3D)) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
  }
  const nuevoTerreno = terreno(config, aereo, en3D);
  if (Boolean(map.getTerrain()) !== Boolean(nuevoTerreno)) map.setTerrain(nuevoTerreno);
}

export function estiloMapa(config, aereo, tramos, tema) {
  const ilustrado = config.ilustrado ?? {};
  const vuelo = config.aereo ?? {};
  const sources = { ...ilustrado.sources };
  const layers = [
    { id: 'visor-fondo', type: 'background', paint: { 'background-color': tema.fondo } },
    ...(ilustrado.layers ?? []),
  ];
  if (vuelo.ortofoto) {
    sources[ortofoto] = vuelo.ortofoto;
    layers.push({ id: ortofoto, type: 'raster', source: ortofoto,
      paint: { 'raster-saturation': -0.22, 'raster-brightness-max': 0.88, 'raster-fade-duration': 0 } });
  }
  if (vuelo.relieve) sources[relieve] = vuelo.relieve;
  if (vuelo.edificios) {
    const { fuente, ...capa } = vuelo.edificios;
    sources[edificiosAereos] = fuente;
    layers.push({ ...capa, id: edificiosAereos, type: 'fill-extrusion', source: edificiosAereos });
  }
  sources[fuenteRuta] = {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: tramos.map(({ index, puntos }) => ({
        type: 'Feature', properties: { index }, geometry: { type: 'LineString', coordinates: puntos },
      })),
    },
  };
  const defRuta = { type: 'line', source: fuenteRuta, layout: { 'line-cap': 'round', 'line-join': 'round' } };
  layers.push(
    { ...defRuta, id: capasRuta[0],
      paint: { 'line-color': tema.acento, 'line-width': 21, 'line-opacity': 0.39, 'line-blur': 10 } },
    { ...defRuta, id: capasRuta[1], paint: { 'line-color': tema.borde, 'line-width': 8 } },
    { ...defRuta, id: capasRuta[2], paint: { 'line-color': tema.acento, 'line-width': 4.5 } },
    { ...defRuta, id: rutaActiva, filter: ['==', ['get', 'index'], -2],
      paint: { 'line-color': tema.realce, 'line-width': 5.5 } },
    { ...defRuta, id: rutaPulsable, paint: { 'line-width': 24, 'line-opacity': 0 } },
  );
  const visibles = visibilidades(config, aereo, true);
  const relieveInicial = terreno(config, aereo, true);
  return {
    version: 8,
    ...(relieveInicial ? { terrain: relieveInicial } : {}),
    light: { anchor: 'viewport', color: '#c6d1e8', intensity: 0.49, position: [1.5, 245, 45] },
    ...(ilustrado.glyphs ? { glyphs: ilustrado.glyphs } : {}),
    ...(ilustrado.sprite ? { sprite: ilustrado.sprite } : {}),
    sources,
    layers: layers.map(capa => visibles.has(capa.id) ? {
      ...capa, layout: { ...capa.layout, visibility: visibles.get(capa.id) ? 'visible' : 'none' },
    } : capa),
  };
}
