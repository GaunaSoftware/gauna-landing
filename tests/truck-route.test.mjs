// Planificador de rutas para camiones: cálculo de cercanía a la ruta, pausas (Reglamento 561/2006) y lectura de datos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
 normalizeRequest, hereVehicleParams, decodeFlexPolyline, cumulativeKm, placesNearRoute, simplifyByDistance,
 parseMinistryStations, compactOverpass, planBreaks, timeline, fmtKm, fmtDuration, fmtPrice, fmtEuro, fmtDayTime,
} from '../src/lib/truck-route.mjs';

// Recta de oeste a este a lo largo del paralelo 40, unos 85 km por grado.
const line = Array.from({ length: 101 }, (_, i) => [40, -4 + i * 0.05]);

test('valida el formulario y aplica los valores del vehículo', () => {
 assert.equal(normalizeRequest({ origin: 'M', destination: 'Madrid' }).ok, false);
 const r = normalizeRequest({ origin: ' Murcia ', destination: 'Madrid', vehicle: 'rigido', height: '3,9', consumption: '', tunnel: 'D' });
 assert.deepEqual(r.value, { origin: 'Murcia', destination: 'Madrid', via: '', vehicle: 'rigido', height: 3.9, consumption: 25, tunnel: 'D' });
 assert.equal(normalizeRequest({ origin: 'A Coruña', destination: 'Vigo', height: '7' }).ok, false);
 assert.equal(normalizeRequest({ origin: 'A Coruña', destination: 'Vigo', vehicle: '__proto__' }).value.vehicle, 'trailer');
 const p = hereVehicleParams({ vehicle: 'trailer', height: 4, tunnel: 'C' });
 assert.equal(p['vehicle[height]'], '400');
 assert.equal(p['vehicle[grossWeight]'], '40000');
 assert.equal(p['vehicle[tunnelCategory]'], 'C');
 assert.equal(hereVehicleParams({ vehicle: 'trailer', height: 4, tunnel: '' })['vehicle[tunnelCategory]'], undefined);
});

test('decodifica el trazado de HERE (ejemplo de la documentación)', () => {
 const pts = decodeFlexPolyline('BFoz5xJ67i1B1B7PzIhaxL7Y');
 assert.equal(pts.length, 4);
 assert.deepEqual(pts[0].map((v) => Math.round(v * 1e5) / 1e5), [50.10228, 8.69821]);
 assert.throws(() => decodeFlexPolyline(''));
});

test('encuentra lo que está cerca de la ruta y en qué kilómetro', () => {
 const cum = cumulativeKm(line);
 assert.ok(Math.abs(cum.at(-1) - 426.6) < 2, `largo ${cum.at(-1)}`);
 const items = [
  { id: 'cerca', lat: 40.009, lng: -3 },   // ~1 km al norte, a mitad de camino
  { id: 'lejos', lat: 40.05, lng: -3 },    // ~5,5 km
  { id: 'fuera', lat: 41, lng: 3 },
  { id: 'roto', lat: NaN, lng: 0 },
 ];
 const near = placesNearRoute(line, items, 2, cum);
 assert.deepEqual(near.map((x) => x.id), ['cerca']);
 assert.ok(Math.abs(near[0].offKm - 1) < 0.05);
 assert.ok(Math.abs(near[0].atKm - cum.at(-1) / 5) < 1);
 assert.ok(simplifyByDistance(line, 20).length < line.length);
});

test('lee los precios del Ministerio con coma decimal', () => {
 const r = parseMinistryStations({ Fecha: '09/12/2026 10:15:00', ListaEESSPrecio: [
  { 'Rótulo': 'EJEMPLO', 'Dirección': 'AUTOVIA A-3 KM 100', Municipio: 'Ejemplo', IDProvincia: '28', Horario: 'L-D: 24H', Latitud: '40,123456', 'Longitud (WGS84)': '-3,654321', 'Precio Gasoleo A': '1,289', 'Precio Adblue': '' },
  { 'Rótulo': 'SIN GASOLEO', Latitud: '40,1', 'Longitud (WGS84)': '-3,6', 'Precio Gasoleo A': '' },
 ] });
 assert.equal(r.date, '09/12/2026 10:15:00');
 assert.equal(r.stations.length, 1);
 assert.deepEqual(r.stations[0], { n: 'EJEMPLO', d: 'AUTOVIA A-3 KM 100, Ejemplo', h: 'L-D: 24H', lat: 40.12346, lng: -3.65432, p: 1.289, b: null, v: '28', m: 'Ejemplo' });
});

test('resume las paradas de OpenStreetMap', () => {
 const stops = compactOverpass({ elements: [
  { type: 'node', lat: 40, lon: -3, tags: { highway: 'services', name: 'Área Ejemplo', shower: 'yes' } },
  { type: 'way', center: { lat: 40.1, lon: -3.1 }, tags: { amenity: 'parking', hgv: 'designated', fee: 'no' } },
  { type: 'node', lat: 40.2, lon: -3.2, tags: { amenity: 'restaurant', name: 'Restaurante Ejemplo' } },
  { type: 'node', lat: 40.2, lon: -3.2, tags: { amenity: 'restaurant', name: 'Duplicado' } },
  { type: 'node', lat: 40.3, lon: -3.3, tags: { shop: 'bakery' } },
 ] });
 assert.deepEqual(stops.map((s) => s.k), ['s', 'p', 'f']);
 assert.deepEqual(stops[0].x, ['duchas']);
 assert.deepEqual(stops[1].x, ['gratis']);
});

test('pausa de 45 min en la última área antes de 4 h 30 de conducción', () => {
 // 400 km en 5 h 20 min (75 km/h). Límite de pausa a 337,5 km; ventana de búsqueda desde 262,5 km.
 const stops = [{ k: 's', atKm: 200 }, { k: 'r', atKm: 300 }, { k: 'p', atKm: 330 }, { k: 'f', atKm: 335 }, { k: 's', atKm: 345 }];
 const plan = planBreaks(400, 320, stops);
 assert.equal(plan.length, 1);
 assert.equal(plan[0].type, 'break');
 assert.equal(plan[0].stop.atKm, 330);
 assert.equal(plan[0].driveMin, 264);
 const t = timeline(new Date('2026-12-10T07:00:00Z'), 320, plan);
 assert.equal(fmtDayTime(t.items[0].at), '10/12/2026 12:24');
 assert.equal(fmtDayTime(t.arrival, new Date('2026-12-10T07:00:00Z')), '14:05');
});

test('sin área conocida, la pausa se marca en el límite', () => {
 const plan = planBreaks(400, 320, []);
 assert.equal(plan[0].stop, null);
 assert.equal(plan[0].driveMin, 270);
});

test('viaje largo: pausa, descanso diario de 11 h y vuelta a empezar', () => {
 // 1.200 km en 15 h (80 km/h), sin áreas.
 const plan = planBreaks(1200, 900, []);
 assert.deepEqual(plan.map((p) => [p.type, p.driveMin]), [['break', 270], ['rest', 540], ['break', 810]]);
 const t = timeline(new Date('2026-12-10T07:00:00Z'), 900, plan);
 assert.equal(t.stoppedMin, 45 + 660 + 45);
 assert.equal(fmtDayTime(t.arrival, new Date('2026-12-10T07:00:00Z')), '11/12/2026 11:30');
 // Un viaje corto no lleva pausas.
 assert.deepEqual(planBreaks(200, 150, []), []);
});

test('formato español', () => {
 assert.equal(fmtKm(1210.4), '1.210 km');
 assert.equal(fmtDuration(325), '5 h 25 min');
 assert.equal(fmtDuration(45), '45 min');
 assert.equal(fmtPrice(1.289), '1,289 €/l');
 assert.equal(fmtEuro(1210), '1.210,00 €');
});

test('la página cita las fuentes y las herramientas salen en el menú y el pie', () => {
 const page = readFileSync(new URL('../src/pages/herramientas/ruta-camion/index.astro', import.meta.url), 'utf8');
 for (const s of ['© colaboradores de OpenStreetMap', 'Ministerio para la Transición Ecológica', 'Reglamento (CE) 561/2006', 'Turnstile']) assert.ok(page.includes(s), s);
 const tools = readFileSync(new URL('../src/config/tools.mjs', import.meta.url), 'utf8');
 assert.ok(tools.includes('/herramientas/ruta-camion/'));
 const footer = readFileSync(new URL('../src/components/Footer.astro', import.meta.url), 'utf8');
 // Hafssa 09/12: «Herramientas» en el menú y las dos herramientas nuevas en el pie, aunque salgan en la home.
 assert.ok(footer.includes('/herramientas/ruta-camion/') && footer.includes('/parking-camiones/'));
 const header = readFileSync(new URL('../src/components/Header.astro', import.meta.url), 'utf8');
 assert.ok(header.includes("href: '/herramientas/'"));
});

test('el mapa solo abre la política de seguridad en la página del planificador', () => {
 const rules = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers;
 const base = rules[0].headers.find((h) => h.key === 'Content-Security-Policy').value;
 assert.ok(!base.includes('openfreemap'));
 const page = rules.find((r) => r.source === '/herramientas/ruta-camion/(.*)').headers.find((h) => h.key === 'Content-Security-Policy').value;
 assert.ok(page.includes('https://tiles.openfreemap.org') && page.includes("worker-src 'self' blob:"));
 for (const directive of base.split('; ')) for (const token of directive.split(' ')) assert.ok(page.split('; ').find((d) => d.split(' ')[0] === directive.split(' ')[0]).split(' ').includes(token), directive);
});

test('parkings: provincia y municipio de la gasolinera más cercana, comida cerca y orden por distancia', async () => {
 const { enrichStops, nearestStops, stopName, PROVINCES } = await import('../src/lib/truck-route.mjs');
 assert.equal(PROVINCES.length, 52);
 assert.equal(new Set(PROVINCES.map((p) => p.slug)).size, 52);
 const stations = [{ lat: 38.0, lng: -1.13, v: '30', m: 'MURCIA' }, { lat: 38.35, lng: -0.48, v: '03', m: 'ALICANTE' }];
 const out = enrichStops([
  { k: 'p', n: '', lat: 38.01, lng: -1.12 },
  { k: 's', n: 'Área Ejemplo', lat: 38.34, lng: -0.49 },
  { k: 'f', n: 'Bar', lat: 38.3412, lng: -0.4901 },
  { k: 'r', n: '', lat: 43.5, lng: -8.2 },
 ], stations);
 assert.equal(out.length, 3, 'Los sitios para comer no son parkings');
 assert.equal(out[0].v, '30');
 assert.equal(stopName(out[0]), 'Aparcamiento para camiones cerca de Murcia');
 assert.deepEqual(out[1].x, ['restaurante cerca']);
 assert.equal(out[2].v, undefined, 'Sin gasolinera cerca no se adivina la provincia');
 const near = nearestStops(out, 38.0, -1.13, 100);
 assert.deepEqual(near.map((s) => s.v), ['30', '03']);
 assert.ok(near[0].dist < near[1].dist);
});

test('la ubicación solo se pide en las páginas de parkings', () => {
 const rules = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers;
 assert.ok(rules[0].headers.find((h) => h.key === 'Permissions-Policy').value.includes('geolocation=()'));
 const pk = rules.find((r) => r.source === '/parking-camiones/(.*)').headers;
 assert.ok(pk.find((h) => h.key === 'Permissions-Policy').value.includes('geolocation=(self)'));
 assert.ok(pk.find((h) => h.key === 'Content-Security-Policy').value.includes('https://tiles.openfreemap.org'));
});

test('parkings: provincia y municipio con los límites del IGN, sin depender del Ministerio (fallo del 12/12: todas a 0)', async () => {
 const { enrichStops, stopName } = await import('../src/lib/truck-route.mjs');
 const { locate, provinceAt } = await import('../src/lib/spain-geo.mjs');
 assert.deepEqual(locate(40.4168, -3.7038), { v: '28', m: 'Madrid' });
 assert.equal(provinceAt(38.878, -6.97), '06', 'Badajoz, junto a la frontera');
 assert.equal(provinceAt(38.88, -7.16), null, 'Elvas (Portugal) no es de España');
 assert.equal(provinceAt(42.69, 2.89), null, 'Perpiñán (Francia) no es de España');
 assert.equal(provinceAt(28.46, -16.25), '38');
 assert.equal(provinceAt(39.57, 2.65), '07');
 assert.equal(provinceAt(35.889, -5.32), '51');
 const out = enrichStops([
  { k: 'p', n: '', lat: 37.99, lng: -1.13 },
  { k: 's', n: '', lat: 40.48, lng: -3.36 },
  { k: 'r', n: '', lat: 38.72, lng: -9.14 },
 ], [], locate);
 assert.deepEqual(out.map((s) => s.v), ['30', '28', undefined]);
 assert.equal(stopName(out[1]), 'Área de servicio cerca de Alcalá de Henares', 'Los nombres del IGN no se pasan a minúsculas');
});

test('la copia diaria sin provincias no deja las páginas de provincias a 0', async () => {
 const src = readFileSync(new URL('../src/lib/truck-data.ts', import.meta.url), 'utf8');
 assert.match(src, /value\.complete === false \|\| !value\.parkings\.some/);
 const script = readFileSync(new URL('../scripts/datos-camiones.mjs', import.meta.url), 'utf8');
 assert.match(script, /enrichStops\(stops, \[\], locate\)/);
});

// Respaldo de precios «Gasolina hoy» (19/12/2026): mismo formato que el Ministerio, con marca y fuente.
import { parseBackupStations, parseCsv, brandOf, priceSource } from '../src/lib/truck-route.mjs';
test('lee el CSV de respaldo con comillas, marca y fecha en hora de Madrid', () => {
  const csv = ['# Gasolineras de prueba', '# Fuente: Gasolina hoy · Actualizado: 2026-12-19T07:10:00.2471+00:00',
    'id_ministerio,rotulo,marca,direccion,municipio,provincia,codigo_ine_provincia,comunidad,latitud,longitud,gasolina_95_eur_l,gasolina_98_eur_l,gasoleo_a_eur_l,gasoleo_premium_eur_l,glp_eur_l,gnc_eur_kg,abierta_24h,ficha,adblue_eur_l',
    '1,Gasolinera Ejemplo,,"Ctra. Ejemplo km 32,3",Pueblo Uno,Bizkaia,48,País Vasco,43.170560,-2.597560,1.349,1.529,1.599,1.659,,,no,https://x/1/,',
    '3,Repsol Autovía Ejemplo km. 6,repsol,Autovía Ejemplo km. 6,Pueblo Dos,Álava,01,País Vasco,42.895670,-2.702280,1.545,1.655,1.735,1.785,,,si,https://x/3/,0.999',
    '4,Sin gasóleo,,Calle,Pueblo,Álava,01,País Vasco,42.8,-2.7,1.5,,,,,,no,https://x/4/,'].join('\n');
  const r = parseBackupStations(csv);
  assert.equal(r.f, 'gasolina_hoy');
  assert.equal(r.date, '19/12/2026 08:10');
  assert.equal(r.stations.length, 2);
  assert.equal(r.stations[0].d, 'Ctra. Ejemplo km 32,3, Pueblo Uno');
  assert.equal(r.stations[0].p, 1.599);
  assert.equal(r.stations[0].r, undefined);
  assert.equal(r.stations[1].r, 'repsol');
  assert.equal(r.stations[1].h, '24H');
  assert.equal(r.stations[1].v, '01');
  assert.equal(r.stations[1].b, 0.999);
  assert.match(priceSource(r.f), /Gasolina hoy/);
  assert.equal(priceSource('ministerio'), 'Ministerio para la Transición Ecológica');
});
test('CSV sin las columnas esperadas no inventa gasolineras', () => {
  assert.equal(parseBackupStations('a,b\n1,2').stations.length, 0);
  assert.deepEqual(parseCsv('"a ""b""",c\n1,2'), [['a "b"', 'c'], ['1', '2']]);
});
test('marca a partir del rótulo del Ministerio', () => {
  assert.equal(brandOf('REPSOL'), 'repsol');
  assert.equal(brandOf('E.S. Cepsa Ejemplo'), 'cepsa');
  assert.equal(brandOf('BALLENOIL'), 'ballenoil');
  assert.equal(brandOf('Gasolinera Pueblo'), '');
  assert.equal(brandOf('BP OIL'), 'bp');
});
