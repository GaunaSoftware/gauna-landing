// Provincia y municipio de un punto de España sin servicios externos (12/12/2026). Solo en el servidor y en
// scripts/datos-camiones.mjs: el archivo de límites pesa ~0,5 MB y no debe llegar al navegador.
// Provincia: el punto está dentro de su contorno (IGN). Municipio: el pueblo de esa provincia con el centro más cercano.
import geo from '../data/espana-geo.json' with { type: 'json' };

const R = 6371;
const km = (lat1, lng1, lat2, lng2) => {
  const dLat = ((lat2 - lat1) * Math.PI) / 180, dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};
const inBox = (b, lng, lat, pad = 0) => lng >= b[0] - pad && lng <= b[2] + pad && lat >= b[1] - pad && lat <= b[3] + pad;
// Par/impar sobre todos los anillos de la provincia: sirve con islas y con huecos (enclaves de otra provincia).
function inside(p, lng, lat) {
  let hit = false;
  for (const r of p.r) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
// Distancia aproximada (km) del punto al borde de la provincia.
function edgeKm(p, lng, lat) {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180), ky = 110.57;
  let best = Infinity;
  for (const r of p.r) for (let i = 1; i < r.length; i++) {
    const ax = (r[i - 1][0] - lng) * kx, ay = (r[i - 1][1] - lat) * ky, bx = (r[i][0] - lng) * kx, by = (r[i][1] - lat) * ky;
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

const towns = new Map();
for (const [code, name, lat, lng] of geo.municipios) { if (!towns.has(code)) towns.set(code, []); towns.get(code).push({ name, lat, lng }); }

/** Código INE de la provincia (dos cifras) o null si el punto no es de España. En la costa admite ~1,5 km de margen. */
export function provinceAt(lat, lng) {
  const hit = geo.provincias.find((p) => inBox(p.b, lng, lat) && inside(p, lng, lat));
  if (hit) return hit.c;
  let best = null, bd = 1.5;
  for (const p of geo.provincias) if (inBox(p.b, lng, lat, 0.03)) { const d = edgeKm(p, lng, lat); if (d < bd) { bd = d; best = p.c; } }
  return best;
}

/** { v: provincia, m: municipio } del punto, o null fuera de España. */
export function locate(lat, lng) {
  const v = provinceAt(lat, lng);
  if (!v) return null;
  let m = null, bd = Infinity;
  for (const t of towns.get(v) || []) { const d = km(lat, lng, t.lat, t.lng); if (d < bd) { bd = d; m = t.name; } }
  return { v, m };
}
