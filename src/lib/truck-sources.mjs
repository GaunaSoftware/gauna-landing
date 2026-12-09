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
export const OVERPASS_QUERY = `[out:json][timeout:120];
area["ISO3166-1"="ES"][admin_level=2]->.es;
(
  nwr["highway"="services"](area.es);
  nwr["highway"="rest_area"](area.es);
  nwr["amenity"="parking"]["hgv"~"^(yes|designated|only)$"](area.es);
  nwr["amenity"="parking"]["parking"="truck"](area.es);
)->.stops;
(
  nwr["amenity"~"^(restaurant|fast_food|cafe)$"](around.stops:250);
  nwr["amenity"~"^(restaurant|fast_food|cafe)$"]["hgv"~"^(yes|designated)$"](area.es);
)->.food;
(.stops; .food;);
out center tags;`;
