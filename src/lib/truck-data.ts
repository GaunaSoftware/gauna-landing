// Datos compartidos del planificador de rutas y de los parkings para camiones (09/12/2026).
// - Gasolineras: servicio REST del Ministerio para la Transición Ecológica, como mucho cada 6 horas por instancia;
//   si no responde, la copia diaria de la rama «datos-camiones».
// - Paradas: copia diaria de OpenStreetMap en la rama «datos-camiones» (scripts/datos-camiones.mjs); si falta,
//   Overpass en directo. Además la CDN de Vercel guarda /api/ruta-camion/* y las páginas /parking-camiones/.
import { parseMinistryStations, compactOverpass, enrichStops } from './truck-route.mjs';
import { MINISTRY_URL as MINISTRY, OVERPASS_SERVERS as OVERPASS, OVERPASS_QUERY, SNAPSHOT_BASE } from './truck-sources.mjs';

export { OVERPASS_QUERY };

type Stations = { date: string; stations: any[] };
type Stops = { date: string; stops: any[]; parkings: any[]; complete?: boolean };
let stations: { at: number; ttl: number; value: Stations } | null = null;
let stops: { at: number; ttl: number; value: Stops } | null = null;
let pendingStations: Promise<Stations | null> | null = null;
let pendingStops: Promise<Stops | null> | null = null;
/** Último motivo de fallo (sin datos sensibles), para saber por qué una respuesta es 503. */
export const lastError: { stations?: string; stops?: string } = {};
const reason = (error: any) => [error?.name, error?.message, error?.cause?.code ?? error?.cause?.message].filter(Boolean).join(': ').slice(0, 300);
const UA = 'Mozilla/5.0 (compatible; gauna.es planificador de rutas para camiones)';

async function snapshot<T>(name: string, ok: (v: any) => boolean): Promise<T> {
  const res = await fetch(SNAPSHOT_BASE + name, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`copia ${name}: HTTP ${res.status}`);
  const value = await res.json();
  if (!ok(value)) throw new Error(`copia ${name}: incompleta`);
  return value as T;
}

/** Precios en directo del Ministerio; si no responde, la copia diaria (con su fecha). */
export function loadStations(): Promise<Stations | null> {
  if (stations && Date.now() - stations.at < stations.ttl) return Promise.resolve(stations.value);
  pendingStations ??= (async () => {
    const errors: string[] = [];
    try {
      const res = await fetch(MINISTRY, { headers: { Accept: 'application/json', 'User-Agent': UA }, signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const value = parseMinistryStations(await res.json());
      if (value.stations.length < 1000) throw new Error('Respuesta incompleta');
      stations = { at: Date.now(), ttl: 6 * 3600e3, value };
    } catch (error) {
      errors.push(`Ministerio: ${reason(error)}`);
      try {
        const value = await snapshot<Stations>('gasolineras.json', (v) => v?.stations?.length > 1000);
        stations = { at: Date.now(), ttl: 30 * 60e3, value }; // volver a probar el Ministerio en 30 min
      } catch (error2) { errors.push(reason(error2)); }
    } finally { pendingStations = null; }
    if (errors.length) { lastError.stations = errors.join(' | '); console.error('[truck-data] Gasolineras:', lastError.stations); } else delete lastError.stations;
    return stations?.value ?? null;
  })();
  return pendingStations;
}

async function liveStops(): Promise<Stops> {
  const deadline = Date.now() + 50_000;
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
  return { date: new Date().toISOString().slice(0, 10), stops: list, parkings: enrichStops(list, st?.stations ?? []), complete: !!st };
}

/** stops: paradas y sitios para comer (planificador); parkings: paradas con provincia y municipio (sin comer).
 *  Primero la copia diaria de GitHub; si no está, Overpass en directo. */
export function loadStops(): Promise<Stops | null> {
  // Solo para pruebas en local sin red: datos de ejemplo de un archivo (nunca se define en Vercel).
  const fixture = typeof process !== 'undefined' ? process.env.TRUCK_DATA_FIXTURE : undefined;
  if (fixture) return import('node:fs').then(({ readFileSync }) => { const f = JSON.parse(readFileSync(fixture, 'utf8')); return { date: f.date, stops: f.stops, parkings: enrichStops(f.stops, f.stations) }; });
  if (stops && Date.now() - stops.at < stops.ttl) return Promise.resolve(stops.value);
  pendingStops ??= (async () => {
    const errors: string[] = [];
    try {
      const value = await snapshot<Stops>('paradas.json', (v) => v?.parkings?.length > 200 && Array.isArray(v?.stops));
      // La copia se renueva cada día: guardarla 6 h; si salió sin provincias, 15 min.
      stops = { at: Date.now(), ttl: value.complete === false ? 15 * 60e3 : 6 * 3600e3, value };
    } catch (error) {
      errors.push(reason(error));
      try {
        const value = await liveStops();
        // Sin precios del Ministerio no hay provincia: guardar solo 15 min y volver a intentarlo.
        stops = { at: Date.now(), ttl: value.complete ? 7 * 24 * 3600e3 : 15 * 60e3, value };
      } catch (error2) { errors.push(reason(error2)); }
    } finally { pendingStops = null; }
    if (!stops) { lastError.stops = errors.join(' | '); console.error('[truck-data] Paradas:', lastError.stops); } else delete lastError.stops;
    return stops?.value ?? null;
  })();
  return pendingStops;
}

export const cdnHeaders = (seconds: number) => ({
  'Vercel-CDN-Cache-Control': `max-age=${seconds}, stale-while-revalidate=${seconds}`,
});
