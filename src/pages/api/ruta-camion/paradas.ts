// Paradas para camiones de OpenStreetMap (© colaboradores de OpenStreetMap, ODbL). La CDN guarda 7 días.
// ?tipo=parkings devuelve solo aparcamientos y áreas, con provincia y municipio (para /parking-camiones/).
import type { APIRoute } from 'astro';
import { loadStops, cdnHeaders, lastError } from '@/lib/truck-data';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const data = await loadStops();
  if (!data) return new Response(JSON.stringify({ error: 'Las paradas no están disponibles ahora mismo.', motivo: lastError.stops ?? null }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  const body = url.searchParams.get('tipo') === 'parkings' ? { date: data.date, stops: data.parkings } : { date: data.date, stops: data.stops };
  return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json; charset=utf-8', ...(data.complete === false ? { 'Vercel-CDN-Cache-Control': 'max-age=900' } : cdnHeaders(604800)) } });
};
