// Planificador de rutas para camiones de gauna.es (09/12/2026). Funciones puras: se usan en el servidor,
// en el navegador y en las pruebas. Sin dependencias.

// ---------- Camiones ----------
export const VEHICLES = {
 trailer: {label: 'Tráiler 40 t', height: 4, width: 2.55, length: 16.5, weight: 40, axles: 5, consumption: 32},
 rigido: {label: 'Rígido 18 t', height: 3.8, width: 2.55, length: 10, weight: 18, axles: 2, consumption: 25},
 furgoneta: {label: 'Furgoneta 3,5 t', height: 2.8, width: 2.1, length: 6.5, weight: 3.5, axles: 2, consumption: 11},
};
export const TUNNEL_CATEGORIES = ['B', 'C', 'D', 'E'];

export const toNumber = (value) => {
 if (typeof value === 'number') return value;
 const n = Number(String(value ?? '').trim().replace(/\s/g, '').replace(/[^\d,.-]/g, '').replace(',', '.'));
 return Number.isFinite(n) ? n : NaN;
};

/** Valida lo que llega del formulario. Devuelve {ok, value} o {ok:false, error}. */
export function normalizeRequest(input = {}) {
 const text = (v, max = 120) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
 const origin = text(input.origin), destination = text(input.destination), via = text(input.via);
 if (origin.length < 2 || destination.length < 2) return {ok: false, error: 'Escribe el origen y el destino.'};
 const vehicleKey = Object.hasOwn(VEHICLES, input.vehicle) ? input.vehicle : 'trailer';
 const base = VEHICLES[vehicleKey];
 const height = input.height === '' || input.height == null ? base.height : toNumber(input.height);
 if (!(height >= 1.5 && height <= 4.9)) return {ok: false, error: 'Revisa la altura: entre 1,50 y 4,90 m.'};
 const consumption = input.consumption === '' || input.consumption == null ? base.consumption : toNumber(input.consumption);
 if (!(consumption >= 5 && consumption <= 80)) return {ok: false, error: 'Revisa el consumo: entre 5 y 80 l/100 km.'};
 const tunnel = TUNNEL_CATEGORIES.includes(input.tunnel) ? input.tunnel : '';
 return {ok: true, value: {origin, destination, via, vehicle: vehicleKey, height, consumption, tunnel}};
}

/** Parámetros del vehículo para el cálculo de ruta para camión de HERE (unidades: cm y kg). */
export function hereVehicleParams({vehicle, height, tunnel}) {
 const v = VEHICLES[vehicle] || VEHICLES.trailer;
 const p = {
  'vehicle[height]': String(Math.round(height * 100)),
  'vehicle[width]': String(Math.round(v.width * 100)),
  'vehicle[length]': String(Math.round(v.length * 100)),
  'vehicle[grossWeight]': String(Math.round(v.weight * 1000)),
  'vehicle[currentWeight]': String(Math.round(v.weight * 1000)),
  'vehicle[axleCount]': String(v.axles),
 };
 if (tunnel) p['vehicle[tunnelCategory]'] = tunnel;
 return p;
}

// ---------- Trazado (flexible polyline v1 de HERE) ----------
export function decodeFlexPolyline(encoded) {
 if (typeof encoded !== 'string' || !encoded || encoded.length > 3_000_000) throw new Error('Trazado no válido.');
 const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
 let index = 0;
 const integer = () => {
  let value = 0, factor = 1;
  while (index < encoded.length) {
   const digit = alphabet.indexOf(encoded[index++]);
   if (digit < 0 || factor > 2 ** 50) throw new Error('Trazado no válido.');
   value += (digit & 31) * factor;
   if (!(digit & 32)) return value;
   factor *= 32;
  }
  throw new Error('Trazado incompleto.');
 };
 const delta = () => { const n = integer(); return n % 2 ? -(n + 1) / 2 : n / 2; };
 if (integer() !== 1) throw new Error('Versión de trazado no compatible.');
 const header = integer(), scale = 10 ** (header & 15), third = (header >> 4) & 7;
 let lat = 0, lng = 0;
 const points = [];
 while (index < encoded.length) {
  lat += delta(); lng += delta(); if (third) delta();
  points.push([lat / scale, lng / scale]);
 }
 return points;
}

const RAD = Math.PI / 180;
export function haversineKm(a, b) {
 const dLat = (b[0] - a[0]) * RAD, dLng = (b[1] - a[1]) * RAD;
 const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(dLng / 2) ** 2;
 return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Reduce el trazado a un punto cada `stepKm` (conserva el primero y el último). Puntos [lat, lng]. */
export function simplifyByDistance(points, stepKm = 0.25) {
 if (points.length < 3) return points.slice();
 const out = [points[0]];
 let acc = 0;
 for (let i = 1; i < points.length - 1; i++) {
  acc += haversineKm(points[i - 1], points[i]);
  if (acc >= stepKm) { out.push(points[i]); acc = 0; }
 }
 out.push(points.at(-1));
 return out;
}

/** Kilómetro acumulado de cada punto del trazado. */
export function cumulativeKm(points) {
 const cum = [0];
 for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + haversineKm(points[i - 1], points[i]));
 return cum;
}

/**
 * Sitios a menos de `maxKm` (en línea recta) del trazado, con el kilómetro de la ruta donde quedan.
 * items: [{lat, lng, ...}]. Usa una rejilla para no medir contra todo el trazado.
 */
export function placesNearRoute(points, items, maxKm = 2, cum = cumulativeKm(points)) {
 if (points.length < 2 || !items?.length) return [];
 const cell = 0.05; // ~5 km
 const key = (lat, lng) => `${Math.floor(lat / cell)}:${Math.floor(lng / cell)}`;
 const grid = new Map();
 for (let i = 0; i < points.length - 1; i++) {
  const [lat, lng] = points[i];
  const k = key(lat, lng);
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push(i);
 }
 const out = [];
 for (const item of items) {
  if (!Number.isFinite(item.lat) || !Number.isFinite(item.lng)) continue;
  const ci = Math.floor(item.lat / cell), cj = Math.floor(item.lng / cell);
  const candidates = new Set();
  for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) for (const s of grid.get(`${ci + di}:${cj + dj}`) || []) { candidates.add(s); if (s > 0) candidates.add(s - 1); }
  if (!candidates.size) continue;
  let best = Infinity, bestKm = 0;
  const kx = 111.32 * Math.cos(item.lat * RAD), ky = 110.57;
  for (const s of candidates) {
   const a = points[s], b = points[s + 1];
   if (!b) continue;
   const ax = (a[1] - item.lng) * kx, ay = (a[0] - item.lat) * ky, bx = (b[1] - item.lng) * kx, by = (b[0] - item.lat) * ky;
   const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
   const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
   const d = Math.hypot(ax + t * dx, ay + t * dy);
   if (d < best) { best = d; bestKm = cum[s] + t * (cum[s + 1] - cum[s]); }
  }
  if (best <= maxKm) out.push({...item, offKm: best, atKm: bestKm});
 }
 return out.sort((a, b) => a.atKm - b.atKm);
}

// ---------- Gasolineras (Ministerio para la Transición Ecológica) ----------
/** Convierte la respuesta del servicio REST de precios de carburantes a una lista compacta. */
export function parseMinistryStations(data) {
 const list = Array.isArray(data?.ListaEESSPrecio) ? data.ListaEESSPrecio : [];
 const out = [];
 for (const s of list) {
  const diesel = toNumber(s['Precio Gasoleo A']);
  const lat = toNumber(s['Latitud']), lng = toNumber(s['Longitud (WGS84)']);
  if (!(diesel > 0) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const adblue = toNumber(s['Precio Adblue']);
  out.push({
   n: String(s['Rótulo'] || 'Gasolinera').trim().slice(0, 60),
   d: [s['Dirección'], s['Municipio']].filter(Boolean).map((x) => String(x).trim()).join(', ').slice(0, 120),
   h: String(s['Horario'] || '').trim().slice(0, 80),
   lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5,
   p: diesel, b: adblue > 0 ? adblue : null,
   v: s['IDProvincia'] ? String(s['IDProvincia']).padStart(2, '0') : '', m: String(s['Municipio'] || '').trim().slice(0, 60),
  });
  const brand = brandOf(s['Rótulo']);
  if (brand) out.at(-1).r = brand;
 }
 return {date: String(data?.Fecha || ''), stations: out, f: 'ministerio'};
}

// Marcas (19/12/2026): para que una empresa con acuerdo con una marca vea solo esas gasolineras en la app del chófer.
// Nombre normalizado en minúsculas, como lo da «Gasolina hoy». Las independientes se quedan sin marca.
export const BRANDS = ['repsol', 'cepsa', 'moeve', 'bp', 'galp', 'shell', 'ballenoil', 'plenergy', 'petroprix', 'petronor', 'carrefour', 'disa', 'avia', 'q8', 'esclatoil', 'bonarea', 'agla', 'gasexpress', 'valcarce', 'alcampo', 'ham', 'beroil', 'eni', 'campsa', 'meroil', 'tamoil', 'esso', 'eroski', 'staroil', 'easygas'];
export function brandOf(rotulo) {
 const words = String(rotulo || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
 const joined = words.join('');
 return BRANDS.find((b) => words.includes(b) || (b.length > 4 && joined.startsWith(b))) || '';
}

/** Lee un CSV con comillas (RFC 4180). Devuelve filas de celdas. */
export function parseCsv(text) {
 const rows = [];
 let row = [], cell = '', quoted = false;
 for (let i = 0; i < text.length; i++) {
  const c = text[i];
  if (quoted) {
   if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c;
  } else if (c === '"') quoted = true;
  else if (c === ',') { row.push(cell); cell = ''; }
  else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
  else cell += c;
 }
 if (cell || row.length) { row.push(cell); rows.push(row); }
 return rows;
}

const madridDate = (iso) => {
 const d = new Date(iso);
 if (Number.isNaN(d.getTime())) return '';
 const parts = Object.fromEntries(new Intl.DateTimeFormat('es-ES', {timeZone: 'Europe/Madrid', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false}).formatToParts(d).map((p) => [p.type, p.value]));
 return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
};

/** Listado de respaldo de «Gasolina hoy» (CSV) con el mismo formato que parseMinistryStations. f: 'gasolina_hoy'. */
export function parseBackupStations(text) {
 const lines = String(text || '');
 const updated = (lines.match(/Actualizado:\s*([0-9T:.\-+]+)/) || [])[1] || '';
 const rows = parseCsv(lines.split('\n').filter((l) => !l.startsWith('#')).join('\n')).filter((r) => r.length > 5);
 const head = rows.shift() || [];
 const col = Object.fromEntries(head.map((h, i) => [h.trim(), i]));
 const need = ['rotulo', 'latitud', 'longitud', 'gasoleo_a_eur_l'];
 if (need.some((k) => col[k] == null)) return {date: '', stations: [], f: 'gasolina_hoy'};
 const get = (r, k) => (col[k] == null ? '' : String(r[col[k]] ?? '').trim());
 const out = [];
 for (const r of rows) {
  const diesel = toNumber(get(r, 'gasoleo_a_eur_l'));
  const lat = toNumber(get(r, 'latitud')), lng = toNumber(get(r, 'longitud'));
  if (!(diesel > 0) || !lat || !lng || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  const adblue = toNumber(get(r, 'adblue_eur_l'));
  const item = {
   n: get(r, 'rotulo').slice(0, 60) || 'Gasolinera',
   d: [get(r, 'direccion'), get(r, 'municipio')].filter(Boolean).join(', ').slice(0, 120),
   h: get(r, 'abierta_24h') === 'si' ? '24H' : '',
   lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5,
   p: diesel, b: adblue > 0 ? adblue : null,
   v: get(r, 'codigo_ine_provincia').padStart(2, '0').replace(/^00$/, ''), m: get(r, 'municipio').slice(0, 60),
  };
  const brand = get(r, 'marca').toLowerCase() || brandOf(item.n);
  if (brand) item.r = brand.slice(0, 30);
  out.push(item);
 }
 return {date: madridDate(updated), stations: out, f: 'gasolina_hoy'};
}

/** Texto de la fuente del precio para mostrar junto a la fecha. */
export function priceSource(f) {
 return f === 'gasolina_hoy'
  ? 'Gasolina hoy (preciosgasolina.es), con datos del Ministerio para la Transición Ecológica'
  : 'Ministerio para la Transición Ecológica';
}

// ---------- Paradas (OpenStreetMap) ----------
export const STOP_KINDS = {s: 'Área de servicio', r: 'Área de descanso', p: 'Aparcamiento para camiones', f: 'Comer'};
/** Convierte la respuesta de Overpass a la lista compacta que guarda la web. */
export function compactOverpass(data) {
 const out = [];
 const seen = new Set();
 for (const el of data?.elements || []) {
  const t = el.tags || {};
  const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
  let k = '';
  if (t.highway === 'services') k = 's';
  else if (t.highway === 'rest_area') k = 'r';
  else if (t.amenity === 'parking') k = 'p';
  else if (['restaurant', 'fast_food', 'cafe'].includes(t.amenity)) k = 'f';
  if (!k) continue;
  const item = {k, n: String(t.name || t.brand || '').slice(0, 60), lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5};
  const extras = [];
  if (t.shower === 'yes' || t.amenity_shower === 'yes') extras.push('duchas');
  if (t.toilets === 'yes') extras.push('aseos');
  if (t.fee === 'no') extras.push('gratis');
  if (t.fee === 'yes') extras.push('de pago');
  if (t.supervised === 'yes' || t.surveillance) extras.push('vigilado');
  if (extras.length) item.x = extras;
  const id = `${k}:${item.lat.toFixed(3)}:${item.lng.toFixed(3)}`;
  if (seen.has(id)) continue;
  seen.add(id);
  out.push(item);
 }
 return out;
}

// ---------- Provincias (códigos INE, los mismos que usa el Ministerio) ----------
export const PROVINCES = [
 ['01', 'Álava', 'alava'], ['02', 'Albacete', 'albacete'], ['03', 'Alicante', 'alicante'], ['04', 'Almería', 'almeria'],
 ['05', 'Ávila', 'avila'], ['06', 'Badajoz', 'badajoz'], ['07', 'Baleares', 'baleares'], ['08', 'Barcelona', 'barcelona'],
 ['09', 'Burgos', 'burgos'], ['10', 'Cáceres', 'caceres'], ['11', 'Cádiz', 'cadiz'], ['12', 'Castellón', 'castellon'],
 ['13', 'Ciudad Real', 'ciudad-real'], ['14', 'Córdoba', 'cordoba'], ['15', 'A Coruña', 'a-coruna'], ['16', 'Cuenca', 'cuenca'],
 ['17', 'Girona', 'girona'], ['18', 'Granada', 'granada'], ['19', 'Guadalajara', 'guadalajara'], ['20', 'Guipúzcoa', 'guipuzcoa'],
 ['21', 'Huelva', 'huelva'], ['22', 'Huesca', 'huesca'], ['23', 'Jaén', 'jaen'], ['24', 'León', 'leon'], ['25', 'Lleida', 'lleida'],
 ['26', 'La Rioja', 'la-rioja'], ['27', 'Lugo', 'lugo'], ['28', 'Madrid', 'madrid'], ['29', 'Málaga', 'malaga'], ['30', 'Murcia', 'murcia'],
 ['31', 'Navarra', 'navarra'], ['32', 'Ourense', 'ourense'], ['33', 'Asturias', 'asturias'], ['34', 'Palencia', 'palencia'],
 ['35', 'Las Palmas', 'las-palmas'], ['36', 'Pontevedra', 'pontevedra'], ['37', 'Salamanca', 'salamanca'],
 ['38', 'Santa Cruz de Tenerife', 'santa-cruz-de-tenerife'], ['39', 'Cantabria', 'cantabria'], ['40', 'Segovia', 'segovia'],
 ['41', 'Sevilla', 'sevilla'], ['42', 'Soria', 'soria'], ['43', 'Tarragona', 'tarragona'], ['44', 'Teruel', 'teruel'],
 ['45', 'Toledo', 'toledo'], ['46', 'Valencia', 'valencia'], ['47', 'Valladolid', 'valladolid'], ['48', 'Vizcaya', 'vizcaya'],
 ['49', 'Zamora', 'zamora'], ['50', 'Zaragoza', 'zaragoza'], ['51', 'Ceuta', 'ceuta'], ['52', 'Melilla', 'melilla'],
].map(([code, name, slug]) => ({code, name, slug}));

/**
 * A cada parada le pone la provincia y el municipio, y marca «restaurante cerca» si hay un sitio para comer a menos
 * de 300 m. Las paradas para comer no se devuelven.
 * Con `locate` (src/lib/spain-geo.mjs, límites del IGN) la provincia y el municipio salen de ahí; si no, de la gasolinera
 * del Ministerio más cercana (a menos de ~25 km). Desde el 12/12/2026 la web y la copia diaria usan `locate`, porque el
 * Ministerio da 503 a GitHub Actions y a Vercel y los parkings se quedaban sin provincia (todas a 0).
 */
export function enrichStops(stops, stations = [], locate = null) {
 const cell = 0.1;
 const key = (lat, lng) => `${Math.floor(lat / cell)}:${Math.floor(lng / cell)}`;
 const index = (items) => { const g = new Map(); for (const it of items) { const k = key(it.lat, it.lng); if (!g.has(k)) g.set(k, []); g.get(k).push(it); } return g; };
 const near = (g, lat, lng, ring) => { const out = []; const ci = Math.floor(lat / cell), cj = Math.floor(lng / cell); for (let i = -ring; i <= ring; i++) for (let j = -ring; j <= ring; j++) out.push(...(g.get(`${ci + i}:${cj + j}`) || [])); return out; };
 const st = index(stations);
 const food = index(stops.filter((s) => s.k === 'f'));
 return stops.filter((s) => s.k !== 'f').map((s) => {
  let best = null, bd = Infinity;
  if (!locate) for (let ring = 1; ring <= 2 && !best; ring++) for (const x of near(st, s.lat, s.lng, ring)) { const d = haversineKm([s.lat, s.lng], [x.lat, x.lng]); if (d < bd) { bd = d; best = x; } }
  const out = {...s};
  delete out.v; delete out.m;
  const at = locate?.(s.lat, s.lng);
  if (at) { out.v = at.v; out.m = at.m; } else if (!locate && best && bd < 25) { out.v = best.v; out.m = best.m; }
  if (near(food, s.lat, s.lng, 1).some((f) => haversineKm([s.lat, s.lng], [f.lat, f.lng]) < 0.3)) out.x = [...(s.x || []), 'restaurante cerca'];
  return out;
 });
}

/** Paradas ordenadas por distancia a un punto, como mucho a `maxKm`. */
export function nearestStops(stops, lat, lng, maxKm = 50, limit = 20) {
 return stops.map((s) => ({...s, dist: haversineKm([lat, lng], [s.lat, s.lng])})).filter((s) => s.dist <= maxKm).sort((a, b) => a.dist - b.dist).slice(0, limit);
}

/** Nombre para mostrar: el de OpenStreetMap o, si no tiene, el tipo y el municipio. */
// El Ministerio da los municipios en mayúsculas («MURCIA»); los del IGN ya vienen bien escritos («Alcalá de Henares»).
const town = (m) => (m === m.toUpperCase() ? m.charAt(0) + m.slice(1).toLowerCase() : m);
export const stopName = (s) => s.n || `${STOP_KINDS[s.k] || 'Parada'}${s.m ? ` cerca de ${town(s.m)}` : ''}`;

// ---------- Tiempos de conducción (Reglamento (CE) 561/2006) ----------
export const RULES = {breakAfter: 270, breakMin: 45, dailyDrive: 540, dailyRest: 660, searchWindow: 60};

/**
 * Plan del viaje con pausas y descansos.
 * totalKm, totalMin: de la ruta. stops: paradas cerca de la ruta con atKm (las que valen para parar).
 * Devuelve [{type:'break'|'rest', atKm, driveMin, stop|null}].
 */
export function planBreaks(totalKm, totalMin, stops = [], rules = RULES) {
 const kmPerMin = totalKm / Math.max(1, totalMin);
 const sorted = [...stops].filter((s) => s.k !== 'f').sort((a, b) => a.atKm - b.atKm);
 const plan = [];
 let pos = 0, sinceBreak = 0, today = 0, guard = 0;
 while (pos < totalMin && guard++ < 60) {
  const restLeft = rules.dailyDrive - today;
  const until = Math.min(rules.breakAfter - sinceBreak, restLeft);
  if (pos + until >= totalMin) break;
  const type = restLeft <= rules.breakAfter - sinceBreak ? 'rest' : 'break';
  const target = pos + until, from = target - rules.searchWindow;
  const options = sorted.filter((s) => s.atKm / kmPerMin <= target && s.atKm / kmPerMin >= Math.max(pos + 15, from));
  const stop = options.at(-1) || null;
  const at = stop ? stop.atKm / kmPerMin : target;
  plan.push({type, atKm: at * kmPerMin, driveMin: Math.round(at), stop});
  today += at - pos;
  pos = at;
  if (type === 'rest') { today = 0; sinceBreak = 0; } else sinceBreak = 0;
 }
 return plan;
}

/** Hora de cada punto del viaje: salida + conducción + pausas anteriores. */
export function timeline(departure, totalMin, plan, rules = RULES) {
 const start = departure instanceof Date ? departure.getTime() : Date.parse(departure);
 let extra = 0;
 const items = plan.map((p) => {
  const at = new Date(start + (p.driveMin + extra) * 60000);
  extra += p.type === 'rest' ? rules.dailyRest : rules.breakMin;
  return {...p, at};
 });
 return {items, arrival: new Date(start + (totalMin + extra) * 60000), stoppedMin: extra};
}

// ---------- Formato español ----------
export const fmtKm = (km) => `${Math.round(km).toLocaleString('es-ES', {useGrouping: 'always'})} km`;
export const fmtDuration = (min) => { const m = Math.round(min); const h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
export const fmtEuro = (n) => `${n.toLocaleString('es-ES', {minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always'})} €`;
export const fmtPrice = (n) => `${n.toLocaleString('es-ES', {minimumFractionDigits: 3, maximumFractionDigits: 3})} €/l`;
// Horas en la zona del navegador (la salida se escribe en hora local); en el servidor y en las pruebas, Madrid.
export const fmtTime = (d, timeZone = 'Europe/Madrid') => d.toLocaleTimeString('es-ES', {hour: '2-digit', minute: '2-digit', timeZone});
export const fmtDayTime = (d, ref, timeZone = 'Europe/Madrid') => {
 const day = (x) => x.toLocaleDateString('es-ES', {timeZone, day: '2-digit', month: '2-digit', year: 'numeric'});
 return ref && day(d) === day(ref) ? fmtTime(d, timeZone) : `${day(d)} ${fmtTime(d, timeZone)}`;
};
