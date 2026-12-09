// Direcciones de los datos públicos y consulta de Overpass, compartidas por la web y por scripts/datos-camiones.mjs.
export const MINISTRY_URL = 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/';
// Servidor principal y réplicas públicas de Overpass: si uno rechaza o falla, se prueba el siguiente.
export const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
// Copia diaria que guarda .github/workflows/datos-camiones.yml en la rama «datos-camiones» (repositorio público).
export const SNAPSHOT_BASE = 'https://raw.githubusercontent.com/GaunaSoftware/gauna-landing/datos-camiones/';
// España en 5 zonas (sur, oeste), (norte, este): la consulta por zonas con [bbox] es mucho más ligera que una sola
// consulta por el área del país, que los servidores públicos cortan por tiempo. Las zonas tocan algo de Portugal,
// Francia y Andorra: esas paradas sirven en ruta y se quedan sin provincia (no salen en las páginas de provincias).
export const OVERPASS_TILES = [
  [35.2, -9.6, 39.0, -3.0], [35.2, -3.0, 39.0, 4.5],
  [39.0, -9.6, 44.0, -3.0], [39.0, -3.0, 44.0, 4.5],
  [27.5, -18.3, 29.5, -13.3],
];
export const overpassQuery = ([s, w, n, e]) => `[out:json][timeout:170][bbox:${s},${w},${n},${e}];
(
  nwr["highway"="services"];
  nwr["highway"="rest_area"];
  nwr["amenity"="parking"]["hgv"~"^(yes|designated|only)$"];
  nwr["amenity"="parking"]["parking"="truck"];
)->.stops;
nwr["amenity"~"^(restaurant|fast_food|cafe)$"](around.stops:250)->.food;
(.stops; .food;);
out center tags;`;
