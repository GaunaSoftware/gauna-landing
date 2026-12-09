// Áreas de servicio, áreas de descanso, aparcamientos para camiones y sitios para comer cerca de ellos, en España,
// sacados de OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL). Se pide a Overpass como mucho
// una vez por semana: la CDN de Vercel guarda la respuesta, así no se usa Overpass en cada visita.
import type { APIRoute } from 'astro';
import { compactOverpass } from '@/lib/truck-route.mjs';

export const prerender = false;

const QUERY = `[out:json][timeout:120];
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
const WEEK = 7 * 24 * 3600 * 1000;
let cache: { at: number; body: string } | null = null;

export const GET: APIRoute = async () => {
  if (!cache || Date.now() - cache.at > WEEK) {
    try {
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'gauna.es planificador de rutas para camiones (1 consulta por semana)' },
        body: new URLSearchParams({ data: QUERY }),
        signal: AbortSignal.timeout(55_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const stops = compactOverpass(await res.json());
      if (stops.length < 200) throw new Error('Respuesta incompleta');
      cache = { at: Date.now(), body: JSON.stringify({ date: new Date().toISOString().slice(0, 10), stops }) };
    } catch (error) {
      console.error('[ruta-camion] No se pudieron leer las paradas de OpenStreetMap:', error);
      if (!cache) return new Response(JSON.stringify({ error: 'Las paradas no están disponibles ahora mismo.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
  }
  return new Response(cache!.body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Vercel-CDN-Cache-Control': 'max-age=604800, stale-while-revalidate=604800',
    },
  });
};
