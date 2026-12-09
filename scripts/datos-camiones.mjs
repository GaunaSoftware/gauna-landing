// Copia diaria de los datos de los parkings y del planificador de rutas (09/12/2026).
// La lanza .github/workflows/datos-camiones.yml y la guarda en la rama «datos-camiones»; la web la lee de ahí
// y solo consulta Overpass o el Ministerio en directo si esa copia no está. Así la web no depende de que esos
// servidores públicos respondan a Vercel (Overpass rechaza a menudo esas consultas).
// Uso: node scripts/datos-camiones.mjs <carpeta de salida> (si ya hay una copia en esa carpeta, se conserva
// lo que no se pueda descargar hoy).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseMinistryStations, compactOverpass, enrichStops } from '../src/lib/truck-route.mjs';
import { OVERPASS_QUERY, OVERPASS_SERVERS, MINISTRY_URL } from '../src/lib/truck-sources.mjs';

const dir = process.argv[2] || 'datos-camiones';
mkdirSync(dir, { recursive: true });
const read = (name) => { const f = join(dir, name); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function attempt(label, fn, tries = 3) {
  for (let i = 1; i <= tries; i++) {
    try { return await fn(); } catch (error) { console.warn(`${label}: intento ${i} fallido: ${error.message}`); if (i < tries) await sleep(60_000 * i); }
  }
  return null;
}

const stations = await attempt('Ministerio', async () => {
  const res = await fetch(MINISTRY_URL, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const value = parseMinistryStations(await res.json());
  if (value.stations.length < 1000) throw new Error('Respuesta incompleta');
  return value;
}) ?? read('gasolineras.json');

const stops = await attempt('Overpass', async () => {
  const errors = [];
  for (const url of OVERPASS_SERVERS) {
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'gauna.es paradas para camiones (1 consulta al día)' }, body: new URLSearchParams({ data: OVERPASS_QUERY }), signal: AbortSignal.timeout(240_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const list = compactOverpass(await res.json());
      if (list.length < 200) throw new Error('Respuesta incompleta');
      return list;
    } catch (error) { errors.push(`${new URL(url).host}: ${error.message}`); }
  }
  throw new Error(errors.join(' | '));
}) ?? read('paradas.json')?.stops;

if (!stations && !stops) { console.error('Sin datos nuevos ni copia anterior'); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
if (stations) writeFileSync(join(dir, 'gasolineras.json'), JSON.stringify(stations));
if (stops) {
  const prev = read('paradas.json');
  const fresh = stops !== prev?.stops;
  writeFileSync(join(dir, 'paradas.json'), JSON.stringify({ date: fresh ? today : prev.date, stops, parkings: enrichStops(stops, stations?.stations ?? []), complete: !!stations }));
}
console.log(`Gasolineras: ${stations?.stations.length ?? 0} (${stations?.date ?? '-'}); paradas: ${stops?.length ?? 0}`);
