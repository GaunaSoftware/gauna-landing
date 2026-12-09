// Datos compartidos del planificador de rutas y de los parkings para camiones (09/12/2026).
// - Gasolineras: servicio REST del Ministerio para la Transición Ecológica, como mucho cada 6 horas por instancia.
// - Paradas: OpenStreetMap vía Overpass, como mucho una vez por semana por instancia; además la CDN de Vercel
//   guarda las respuestas de /api/ruta-camion/* y de las páginas /parking-camiones/.
import { parseMinistryStations, compactOverpass, enrichStops } from './truck-route.mjs';

const MINISTRY = 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/';
// Servidor principal y réplicas públicas de Overpass: si uno rechaza o falla, se prueba el siguiente.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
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

type Stations = { date: string; stations: any[] };
type Stops = { date: string; stops: any[]; parkings: any[]; complete?: boolean };
let stations: { at: number; value: Stations } | null = null;
let stops: { at: number; ttl: number; value: Stops } | null = null;
let pendingStations: Promise<Stations | null> | null = null;
let pendingStops: Promise<Stops | null> | null = null;
/** Último motivo de fallo (sin datos sensibles), para saber por qué una respuesta es 503. */
export const lastError: { stations?: string; stops?: string } = {};
const reason = (error: any) => [error?.name, error?.message, error?.cause?.code ?? error?.cause?.message].filter(Boolean).join(': ').slice(0, 300);
const UA = 'Mozilla/5.0 (compatible; gauna.es planificador de rutas para camiones)';

export function loadStations(): Promise<Stations | null> {
  if (stations && Date.now() - stations.at < 6 * 3600e3) return Promise.resolve(stations.value);
  pendingStations ??= (async () => {
    try {
      const res = await fetch(MINISTRY, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const value = parseMinistryStations(await res.json());
      if (value.stations.length < 1000) throw new Error('Respuesta incompleta');
      stations = { at: Date.now(), value };
      delete lastError.stations;
    } catch (error) {
      lastError.stations = reason(error);
      console.error('[truck-data] Precios del Ministerio no disponibles:', error);
    } finally { pendingStations = null; }
    return stations?.value ?? null;
  })();
  return pendingStations;
}

/** stops: paradas y sitios para comer (planificador); parkings: paradas con provincia y municipio (sin comer). */
export function loadStops(): Promise<Stops | null> {
  // Solo para pruebas en local sin red: datos de ejemplo de un archivo (nunca se define en Vercel).
  const fixture = typeof process !== 'undefined' ? process.env.TRUCK_DATA_FIXTURE : undefined;
  if (fixture) return import('node:fs').then(({ readFileSync }) => { const f = JSON.parse(readFileSync(fixture, 'utf8')); return { date: f.date, stops: f.stops, parkings: enrichStops(f.stops, f.stations) }; });
  if (stops && Date.now() - stops.at < stops.ttl) return Promise.resolve(stops.value);
  pendingStops ??= (async () => {
    try {
      const deadline = Date.now() + 55_000;
      const [list, st] = await Promise.all([
        (async () => {
          const errors: string[] = [];
          for (const url of OVERPASS) {
            const left = deadline - Date.now();
            if (left < 5_000) break;
            try {
              const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'gauna.es paradas para camiones (1 consulta por semana)' },
                body: new URLSearchParams({ data: OVERPASS_QUERY }), signal: AbortSignal.timeout(left),
              });
              if (!res.ok) throw new Error(`HTTP ${res.status}`);
              const found = compactOverpass(await res.json());
              if (found.length < 200) throw new Error('Respuesta incompleta');
              return found;
            } catch (error) { errors.push(`${new URL(url).host}: ${reason(error)}`); }
          }
          throw new Error(errors.join(' | ') || 'Sin tiempo');
        })(),
        loadStations(),
      ]);
      delete lastError.stops;
      // Sin precios del Ministerio no hay provincia: guardar solo 15 min y volver a intentarlo.
      stops = { at: Date.now(), ttl: st ? 7 * 24 * 3600e3 : 15 * 60e3, value: { date: new Date().toISOString().slice(0, 10), stops: list, parkings: enrichStops(list, st?.stations ?? []), complete: !!st } };
    } catch (error) {
      lastError.stops = reason(error);
      console.error('[truck-data] Paradas de OpenStreetMap no disponibles:', error);
    } finally { pendingStops = null; }
    return stops?.value ?? null;
  })();
  return pendingStops;
}

export const cdnHeaders = (seconds: number) => ({
  'Vercel-CDN-Cache-Control': `max-age=${seconds}, stale-while-revalidate=${seconds}`,
});
