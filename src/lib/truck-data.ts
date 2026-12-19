// Datos compartidos del planificador de rutas y de los parkings para camiones (09/12/2026).
// - Gasolineras: servicio REST del Ministerio para la Transición Ecológica, como mucho cada 6 horas por instancia;
//   si no responde, la copia diaria de la rama «datos-camiones».
// - Paradas: copia diaria de OpenStreetMap en la rama «datos-camiones» (scripts/datos-camiones.mjs). Además la CDN de Vercel guarda /api/ruta-camion/* y las páginas /parking-camiones/.
import { parseMinistryStations, parseBackupStations, enrichStops } from './truck-route.mjs';
import { MINISTRY_URL as MINISTRY, SNAPSHOT_BASE, BACKUP_URL } from './truck-sources.mjs';
import { locate } from './spain-geo.mjs';

type Stations = { date: string; stations: any[]; f?: string };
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
      // Respaldo (19/12/2026): mismo listado publicado por «Gasolina hoy» (CC BY 4.0); la web dice de dónde viene.
      try {
        const res = await fetch(BACKUP_URL, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(25_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const value = parseBackupStations(await res.text());
        if (value.stations.length < 1000) throw new Error('Respuesta incompleta');
        stations = { at: Date.now(), ttl: 30 * 60e3, value }; // volver a probar el Ministerio en 30 min
      } catch (error2) {
        errors.push(`Gasolina hoy: ${reason(error2)}`);
        try {
          const value = await snapshot<Stations>('gasolineras.json', (v) => v?.stations?.length > 1000);
          stations = { at: Date.now(), ttl: 30 * 60e3, value };
        } catch (error3) { errors.push(reason(error3)); }
      }
    } finally { pendingStations = null; }
    if (errors.length) { lastError.stations = errors.join(' | '); console.error('[truck-data] Gasolineras:', lastError.stations); } else delete lastError.stations;
    return stations?.value ?? null;
  })();
  return pendingStations;
}

/** stops: paradas y sitios para comer (planificador); parkings: paradas con provincia y municipio (sin comer).
 *  Salen de la copia diaria de GitHub: Overpass no admite consultas de este tamaño desde la web en directo. */
export function loadStops(): Promise<Stops | null> {
  // Solo para pruebas en local sin red: datos de ejemplo de un archivo (nunca se define en Vercel).
  const fixture = typeof process !== 'undefined' ? process.env.TRUCK_DATA_FIXTURE : undefined;
  if (fixture) return import('node:fs').then(({ readFileSync }) => { const f = JSON.parse(readFileSync(fixture, 'utf8')); return { date: f.date, stops: f.stops, parkings: f.stations ? enrichStops(f.stops, f.stations) : enrichStops(f.stops, [], locate).filter((p: any) => p.v) }; });
  if (stops && Date.now() - stops.at < stops.ttl) return Promise.resolve(stops.value);
  pendingStops ??= (async () => {
    const errors: string[] = [];
    try {
      const value = await snapshot<Stops>('paradas.json', (v) => v?.parkings?.length > 200 && Array.isArray(v?.stops));
      // Copia sin provincias (hecha cuando la provincia salía del Ministerio y este no respondía): se las pone aquí
      // con los límites del IGN. Si no, las páginas de provincias salen a 0.
      if (value.complete === false || !value.parkings.some((p: any) => p.v)) {
        value.parkings = enrichStops(value.stops, [], locate).filter((p: any) => p.v);
        value.complete = true;
      }
      // La copia se renueva cada día: guardarla 6 h.
      stops = { at: Date.now(), ttl: 6 * 3600e3, value };
    } catch (error) { errors.push(reason(error)); } finally { pendingStops = null; }
    if (!stops) { lastError.stops = errors.join(' | '); console.error('[truck-data] Paradas:', lastError.stops); } else delete lastError.stops;
    return stops?.value ?? null;
  })();
  return pendingStops;
}

export const cdnHeaders = (seconds: number) => ({
  'Vercel-CDN-Cache-Control': `max-age=${seconds}, stale-while-revalidate=${seconds}`,
});
