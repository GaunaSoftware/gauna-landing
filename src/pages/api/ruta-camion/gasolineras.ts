// Precios del gasóleo de todas las gasolineras de España, del servicio de datos abiertos del Ministerio para la
// Transición Ecológica. Se pide como mucho una vez cada 6 horas: la CDN de Vercel guarda la respuesta.
import type { APIRoute } from 'astro';
import { parseMinistryStations } from '@/lib/truck-route.mjs';

export const prerender = false;

const SOURCE = 'https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/EstacionesTerrestres/';
const SIX_HOURS = 6 * 3600 * 1000;
let cache: { at: number; body: string } | null = null;

export const GET: APIRoute = async () => {
  if (!cache || Date.now() - cache.at > SIX_HOURS) {
    try {
      const res = await fetch(SOURCE, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseMinistryStations(await res.json());
      if (parsed.stations.length < 1000) throw new Error('Respuesta incompleta');
      cache = { at: Date.now(), body: JSON.stringify(parsed) };
    } catch (error) {
      console.error('[ruta-camion] No se pudieron leer los precios del Ministerio:', error);
      if (!cache) return new Response(JSON.stringify({ error: 'Los precios del gasóleo no están disponibles ahora mismo.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
    }
  }
  return new Response(cache!.body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Vercel-CDN-Cache-Control': 'max-age=21600, stale-while-revalidate=86400',
    },
  });
};
