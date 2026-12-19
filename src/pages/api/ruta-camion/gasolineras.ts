// Precios del gasóleo de todas las gasolineras de España (Ministerio para la Transición Ecológica). La CDN guarda 6 h.
import type { APIRoute } from 'astro';
import { loadStations, cdnHeaders, lastError } from '@/lib/truck-data';

export const prerender = false;

export const GET: APIRoute = async () => {
  const data = await loadStations();
  if (!data) return new Response(JSON.stringify({ error: 'Los precios del gasóleo no están disponibles ahora mismo.', motivo: lastError.stations ?? null }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  const stations = data.stations.map(({ v, m, ...rest }) => rest);
  return new Response(JSON.stringify({ date: data.date, f: data.f ?? 'ministerio', stations }), { headers: { 'Content-Type': 'application/json; charset=utf-8', ...cdnHeaders(lastError.stations ? 1800 : 21600) } });
};
