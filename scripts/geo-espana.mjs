// Genera src/data/espana-geo.json: contorno de cada provincia y centro de cada municipio de España (12/12/2026).
// Sirve para saber en qué provincia y cerca de qué pueblo está cada parking sin depender del Ministerio, que
// responde 503 a GitHub Actions y a Vercel (por eso las páginas de provincias salían a 0).
// Datos: paquete es-atlas 0.6.0 (MIT), hecho con los límites del Instituto Geográfico Nacional (CC-BY 4.0,
// © Instituto Geográfico Nacional). Solo hace falta volver a lanzarlo si cambian los límites.
// Uso: npm pack es-atlas@0.6.0 && tar xzf es-atlas-0.6.0.tgz && node scripts/geo-espana.mjs package/es/municipalities.json
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('Uso: node scripts/geo-espana.mjs <es-atlas/es/municipalities.json>'); process.exit(1); }
const topo = JSON.parse(readFileSync(file, 'utf8'));
const [sx, sy] = topo.transform.scale;
const [tx, ty] = topo.transform.translate;
const round = (n) => Math.round(n * 1e4) / 1e4;
// Arcos de TopoJSON: posiciones cuantizadas y en diferencias.
const arcs = topo.arcs.map((arc) => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [round(x * sx + tx), round(y * sy + ty)]; }); });
const arc = (i) => (i < 0 ? [...arcs[~i]].reverse() : arcs[i]);
const ring = (ids) => { const out = []; ids.forEach((id, n) => out.push(...(n ? arc(id).slice(1) : arc(id)))); return out; };
const polygons = (g) => (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []);
const area = (r) => r.reduce((t, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return t + x * y2 - x2 * y; }, 0) / 2;
function centroid(r) {
  let a = 0, cx = 0, cy = 0;
  r.forEach(([x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; const f = x * y2 - x2 * y; a += f; cx += (x + x2) * f; cy += (y + y2) * f; });
  return a ? [cx / (3 * a), cy / (3 * a)] : r[0];
}

const provinces = topo.objects.provinces.geometries
  .filter((g) => /^\d\d$/.test(g.id) && Number(g.id) <= 52) // 53/54: territorios compartidos, no son provincias
  .map((g) => {
    const rings = polygons(g).flatMap((poly) => poly.map(ring));
    const all = rings.flat();
    const bbox = [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))];
    return { c: g.id, b: bbox, r: rings };
  });

// Municipios: centro del trozo más grande. Las «Comunidad de …» y «Ledanía …» son terrenos compartidos, no pueblos.
const municipalities = topo.objects.municipalities.geometries
  .filter((g) => /^\d{5}$/.test(g.id) && Number(g.id.slice(0, 2)) <= 52 && !/^(Comunidad|Ledanía|Condominio|Facería|Parzonería|Mancomunidad)\b/.test(g.properties.name))
  .map((g) => {
    const biggest = polygons(g).map((poly) => ring(poly[0])).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0];
    const [lng, lat] = centroid(biggest);
    return [g.id.slice(0, 2), g.properties.name, round(lat), round(lng)];
  });

writeFileSync(new URL('../src/data/espana-geo.json', import.meta.url), JSON.stringify({ fuente: 'es-atlas 0.6.0 (MIT) con límites del Instituto Geográfico Nacional (CC-BY 4.0)', provincias: provinces, municipios: municipalities }));
console.log(`Provincias: ${provinces.length}; municipios: ${municipalities.length}`);
