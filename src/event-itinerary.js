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
        paint:{ 'fill-color':'#3e4655' } },
      { id:'roads', type:'line', source:'streets', 'source-layer':'transportation',
        filter:['!=',['get','class'],'rail'], layout:{ 'line-cap':'round','line-join':'round' },
        paint:{ 'line-color':'#626b7a','line-width':['interpolate',['linear'],['zoom'],12,1,18,8] } },
      { id:'buildings-3d', type:'fill-extrusion', source:'streets', 'source-layer':'building', minzoom:14,
        paint:{ 'fill-extrusion-color':'#495467','fill-extrusion-height':['coalesce',['get','render_height'],6],
          'fill-extrusion-base':['coalesce',['get','render_min_height'],0] } },
      { id:'street-names', type:'symbol', source:'streets', 'source-layer':'transportation_name', minzoom:14,
        layout:{ 'symbol-placement':'line','text-field':['coalesce',['get','name:es'],['get','name'],''],
          'text-font':['Noto Sans Regular'],'text-size':12 },
        paint:{ 'text-color':'#eeeeef','text-halo-color':'#202733','text-halo-width':1 } },
    ],
    creditos:[
      { nombre:'OpenFreeMap',url:'https://openfreemap.org/' },
      { nombre:'© OpenMapTiles',url:'https://openmaptiles.org/' },
      { nombre:'© OpenStreetMap',url:'https://www.openstreetmap.org/copyright' },
    ],
  },
};

export async function showEventItinerary(container,itinerary) {
  try {
    await import('./visor-itinerario/index.js');
    if (!container.isConnected) return;
    const viewer = document.createElement('visor-itinerario');
    viewer.configMapa = streetMap;
    viewer.tema = { acento:'#ff7b83',realce:'#ffe1e3',fondo:'#202733' };
    viewer.trazado = itinerary.trazado;
    viewer.etapas = itinerary.etapas;
    container.replaceChildren(viewer);
  } catch {
    container.querySelector('[role="status"]').textContent = 'No se pudo cargar el visor del itinerario.';
  }
}
