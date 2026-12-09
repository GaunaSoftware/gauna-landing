// Sitúa una ciudad o un pueblo (para «buscar parkings cerca de…»). HERE, con la clave de la web. La CDN guarda 30 días.
import type { APIRoute } from 'astro';
import { getClientIp } from '@/lib/security';
import { cdnHeaders } from '@/lib/truck-data';

export const prerender = false;

const env = (name: string) => import.meta.env[name] || (typeof process !== 'undefined' ? process.env[name] : undefined);
const hits = new Map<string, { count: number; start: number }>();
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...extra } });

export const GET: APIRoute = async ({ url, request }) => {
  const key = env('HERE_API_KEY_WEB');
  if (!key) return json({ error: 'La búsqueda no está disponible ahora mismo.' }, 503);
  const q = (url.searchParams.get('q') || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  if (q.length < 2) return json({ error: 'Escribe una ciudad o un pueblo.' }, 400);
  const ip = getClientIp(request), now = Date.now(), entry = hits.get(ip);
  if (hits.size > 2000) hits.clear();
  if (!entry || now - entry.start > 600_000) hits.set(ip, { count: 1, start: now });
  else if (++entry.count > 30) return json({ error: 'Has hecho muchas búsquedas seguidas. Espera unos minutos.' }, 429);
  try {
    const params = new URLSearchParams({ q, in: 'countryCode:ESP', lang: 'es-ES', limit: '1', apiKey: key });
    const res = await fetch(`https://geocode.search.hereapi.com/v1/geocode?${params}`, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const item = (await res.json()).items?.[0];
    if (!item?.position) return json({ error: `No encontramos «${q}».` }, 404);
    const a = item.address || {};
    return json({ lat: item.position.lat, lng: item.position.lng, label: [a.city || item.title, a.county].filter(Boolean).join(', ') }, 200, cdnHeaders(2592000));
  } catch (error) {
    console.error('[parkings] Error al situar el lugar:', error);
    return json({ error: 'No hemos podido buscar ese lugar ahora mismo.' }, 502);
  }
};
