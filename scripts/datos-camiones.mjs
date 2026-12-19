// Copia diaria de los datos de los parkings y del planificador de rutas (09/12/2026).
// La lanza .github/workflows/datos-camiones.yml y la guarda en la rama «datos-camiones»; la web la lee de ahí
// y solo consulta Overpass o el Ministerio en directo si esa copia no está. Así la web no depende de que esos
// servidores públicos respondan a Vercel (Overpass rechaza a menudo esas consultas).
// Uso: node scripts/datos-camiones.mjs <carpeta de salida> (si ya hay una copia en esa carpeta, se conserva
// lo que no se pueda descargar hoy).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseMinistryStations, parseBackupStations, compactOverpass, enrichStops } from '../src/lib/truck-route.mjs';
import { locate } from '../src/lib/spain-geo.mjs';
import { OVERPASS_TILES, overpassQuery, OVERPASS_SERVERS, MINISTRY_URL, BACKUP_URL } from '../src/lib/truck-sources.mjs';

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
})
// Respaldo (19/12/2026): el mismo listado del Ministerio publicado por «Gasolina hoy» (CC BY 4.0), con su fuente.
?? await attempt('Gasolina hoy', async () => {
  const res = await fetch(BACKUP_URL, { headers: { 'User-Agent': 'gauna.es planificador de rutas para camiones (1 consulta al día)' }, signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const value = parseBackupStations(await res.text());
  if (value.stations.length < 1000) throw new Error('Respuesta incompleta');
  return value;
}, 2) ?? read('gasolineras.json');

// Una consulta por zona; cada zona prueba los servidores en orden y se reintenta por separado.
async function tile(bbox) {
  const errors = [];
  for (const url of OVERPASS_SERVERS) {
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'gauna.es paradas para camiones (1 consulta al día)' }, body: new URLSearchParams({ data: overpassQuery(bbox) }), signal: AbortSignal.timeout(200_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (!text.startsWith('{')) throw new Error(`no es JSON: ${text.replace(/\s+/g, ' ').slice(0, 200)}`);
      const data = JSON.parse(text);
      if (data.remark) throw new Error(`Overpass: ${data.remark}`);
      return data.elements || [];
    } catch (error) { errors.push(`${new URL(url).host}: ${error.message}`); }
  }
  throw new Error(errors.join(' | '));
}
const elements = [];
let failed = 0;
for (const bbox of OVERPASS_TILES) {
  const got = await attempt(`Overpass ${bbox.join(',')}`, () => tile(bbox));
  if (got) elements.push(...got); else failed++;
  await sleep(5_000);
}
const fresh = failed === 0 ? compactOverpass({ elements }) : null;
if (failed) console.warn(`Overpass: ${failed} zonas sin datos; se conserva la copia anterior si la hay`);
const stops = (fresh && fresh.length >= 200 ? fresh : null) ?? read('paradas.json')?.stops;

if (!stations && !stops) { console.error('Sin datos nuevos ni copia anterior'); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
if (stations) writeFileSync(join(dir, 'gasolineras.json'), JSON.stringify(stations));
if (stops) {
  const prev = read('paradas.json');
  const isNew = stops !== prev?.stops;
  // Provincia y municipio con los límites del IGN (no dependen del Ministerio). Solo los parkings de España: las zonas
  // de Overpass tocan Portugal, Francia y Andorra.
  const parkings = enrichStops(stops, [], locate).filter((p) => p.v);
  writeFileSync(join(dir, 'paradas.json'), JSON.stringify({ date: isNew ? today : prev.date, stops, parkings, complete: true }));
}
console.log(`Gasolineras: ${stations?.stations.length ?? 0} (${stations?.date ?? '-'}, ${stations?.f ?? '-'}); paradas: ${stops?.length ?? 0}`);
