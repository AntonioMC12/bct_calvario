const tilesOrigin = 'https://tiles.openfreemap.org';
const streetMap = {
  ilustrado:{
    sources:{ streets:{ type:'vector',url:tilesOrigin + '/planet' } },
    glyphs:tilesOrigin + '/fonts/{fontstack}/{range}.pbf',
    capas3D:['buildings-3d'],
    layers:[
      { id:'water', type:'fill', source:'streets', 'source-layer':'water',
        paint:{ 'fill-color':'#304a63' } },
      { id:'buildings', type:'fill', source:'streets', 'source-layer':'building', minzoom:13,
        paint:{ 'fill-color':'#403a35' } },
      { id:'roads', type:'line', source:'streets', 'source-layer':'transportation',
        filter:['!=',['get','class'],'rail'], layout:{ 'line-cap':'round','line-join':'round' },
        paint:{ 'line-color':'#74665c','line-width':['interpolate',['linear'],['zoom'],12,1,18,8] } },
      { id:'buildings-3d', type:'fill-extrusion', source:'streets', 'source-layer':'building', minzoom:14,
        paint:{ 'fill-extrusion-color':'#514843','fill-extrusion-height':['coalesce',['get','render_height'],6],
          'fill-extrusion-base':['coalesce',['get','render_min_height'],0] } },
      { id:'street-names', type:'symbol', source:'streets', 'source-layer':'transportation_name', minzoom:14,
        layout:{ 'symbol-placement':'line','text-field':['coalesce',['get','name:es'],['get','name'],''],
          'text-font':['Noto Sans Regular'],'text-size':12 },
        paint:{ 'text-color':'#f1ede5','text-halo-color':'#1c1c17','text-halo-width':1 } },
    ],
    creditos:[
      { nombre:'OpenFreeMap',url:'https://openfreemap.org/' },
      { nombre:'© OpenMapTiles',url:'https://openmaptiles.org/' },
      { nombre:'© OpenStreetMap',url:'https://www.openstreetmap.org/copyright' },
    ],
  },
};

const nuevaCarteya = {
  ilustrado:{
    ...streetMap.ilustrado,
    ocultarEnAereo:streetMap.ilustrado.layers.map(layer => layer.id),
  },
  aereo:{
    ortofoto:{
      type:'raster',
      tiles:['https://tms-pnoa-ma.idee.es/1.0.0/pnoa-ma/{z}/{x}/{y}.jpeg'],
      scheme:'tms',
      tileSize:256,
      maxzoom:19,
    },
    creditos:[{ nombre:'PNOA © IGN-CNIG · CC BY 4.0',url:'https://pnoa.ign.es/pnoa-imagen/visualizadores-y-servicios-web' }],
  },
};

export async function showEventItinerary(container,itinerary) {
  try {
    await import('./visor-itinerario/index.js');
    if (!container.isConnected) return;
    const viewer = document.createElement('visor-itinerario');
    const inNuevaCarteya = itinerary.trazado.coordinates.every(([lon,lat]) =>
      lon >= -4.479 && lon <= -4.455 && lat >= 37.577 && lat <= 37.596);
    viewer.configMapa = inNuevaCarteya ? nuevaCarteya : streetMap;
    viewer.trazado = itinerary.trazado;
    viewer.etapas = itinerary.etapas.some(stage => stage.vertice === 0 || stage.fraccion === 0)
      ? itinerary.etapas : [{ nombre:'Salida',vertice:0 }, ...itinerary.etapas];
    container.replaceChildren(viewer);
  } catch {
    container.querySelector('[role="status"]').textContent = 'No se pudo cargar el visor del itinerario.';
  }
}
