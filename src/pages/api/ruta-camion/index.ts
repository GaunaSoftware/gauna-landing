// Ruta para camión de la herramienta gratuita /herramientas/ruta-camion/.
// Sitúa origen, destino y «pasando por» y calcula la ruta con el perfil del camión (HERE, clave HERE_API_KEY_WEB,
// distinta de la del programa). Protección: verificación anti-spam la primera vez (sesión firmada de 2 horas),
// límite por IP y tope diario por instancia para no pasar del plan gratuito.
import type { APIRoute } from 'astro';
import { verifyTurnstile, getClientIp } from '@/lib/security';
import { createSession, verifySession } from '@/lib/sales-chat.mjs';
import { normalizeRequest, hereVehicleParams, decodeFlexPolyline, simplifyByDistance } from '@/lib/truck-route.mjs';

export const prerender = false;

const env = (name: string) => import.meta.env[name] || (typeof process !== 'undefined' ? process.env[name] : undefined);
const HERE_KEY = env('HERE_API_KEY_WEB');
const SESSION_SECRET = env('ROUTE_SESSION_SECRET') || HERE_KEY;
const DAILY_CAP = Number(env('ROUTE_DAILY_CAP')) || 300;

const hits = new Map<string, { count: number; start: number }>();
const WINDOW_MS = 10 * 60 * 1000, MAX_PER_WINDOW = 15;
let day = '', today = 0;
function allowed(ip: string) {
  const now = Date.now();
  if (hits.size > 2000) for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k);
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) { hits.set(ip, { count: 1, start: now }); return true; }
  entry.count += 1;
  return entry.count <= MAX_PER_WINDOW;
}
function underDailyCap() {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== day) { day = d; today = 0; }
  today += 1;
  return today <= DAILY_CAP;
}

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const places = new Map<string, { lat: number; lng: number; label: string }>();
async function geocode(q: string) {
  const key = q.toLowerCase();
  if (places.has(key)) return places.get(key)!;
  const params = new URLSearchParams({ q, in: 'countryCode:ESP,PRT,FRA,AND', lang: 'es-ES', limit: '1', apiKey: HERE_KEY! });
  const res = await fetch(`https://geocode.search.hereapi.com/v1/geocode?${params}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`geocode ${res.status}`);
  const item = (await res.json()).items?.[0];
  if (!item?.position) return null;
  const a = item.address || {};
  const label = [a.city || a.district || item.title, a.county && a.county !== a.city ? a.county : '', a.countryCode && a.countryCode !== 'ESP' ? a.countryName : ''].filter(Boolean).join(', ').slice(0, 120);
  const value = { lat: item.position.lat, lng: item.position.lng, label };
  if (places.size > 3000) places.clear();
  places.set(key, value);
  return value;
}

const NOTICES: Record<string, string> = {
  violatedVehicleRestriction: 'Hay un tramo con limitación para tu camión (altura, peso o longitud).',
  violatedAdminWideVehicleRestriction: 'La ruta pasa por una zona con restricción para camiones.',
  violatedZoneRestriction: 'La ruta atraviesa una zona con acceso restringido.',
  violatedBlockedRoad: 'La ruta incluye una carretera cortada.',
  violatedTransportMode: 'Un tramo de la ruta no está permitido para camiones.',
  violatedAvoidDifficultTurns: 'La ruta incluye giros difíciles para un camión.',
  seasonalClosure: 'Una carretera de la ruta puede cerrar por temporada.',
};

export const POST: APIRoute = async ({ request }) => {
  if (!HERE_KEY) return json({ error: 'El planificador no está disponible ahora mismo.', unavailable: true }, 503);
  const ip = getClientIp(request);
  if (!allowed(ip)) return json({ error: 'Has calculado muchas rutas seguidas. Espera unos minutos, por favor.' }, 429);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json({ error: 'Solicitud no válida.' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Solicitud no válida.' }, 400);

  let session = typeof body.session === 'string' ? body.session : '';
  if (!verifySession(SESSION_SECRET, session)) {
    const ok = await verifyTurnstile(typeof body.turnstileToken === 'string' ? body.turnstileToken : undefined, ip);
    if (!ok) return json({ error: 'No hemos podido comprobar que no eres un robot. Recarga la página y prueba otra vez.', verify: true }, 403);
    session = createSession(SESSION_SECRET);
  }

  const input = normalizeRequest(body);
  if (!input.ok) return json({ error: input.error }, 400);
  if (!underDailyCap()) return json({ error: 'Hoy se han calculado muchas rutas. Vuelve a probar mañana.' }, 429);
  const r = input.value;

  try {
    const [from, to, via] = await Promise.all([geocode(r.origin), geocode(r.destination), r.via ? geocode(r.via) : Promise.resolve(null)]);
    if (!from) return json({ error: `No encontramos «${r.origin}». Prueba con el nombre del pueblo o la ciudad.` }, 422);
    if (!to) return json({ error: `No encontramos «${r.destination}». Prueba con el nombre del pueblo o la ciudad.` }, 422);
    if (r.via && !via) return json({ error: `No encontramos «${r.via}». Prueba con el nombre del pueblo o la ciudad.` }, 422);

    const params = new URLSearchParams({
      apiKey: HERE_KEY, transportMode: 'truck', routingMode: 'fast',
      origin: `${from.lat},${from.lng}`, destination: `${to.lat},${to.lng}`,
      return: 'summary,polyline,routeLabels', lang: 'es-ES',
      ...hereVehicleParams(r),
    });
    if (via) params.append('via', `${via.lat},${via.lng}`);
    const res = await fetch(`https://router.hereapi.com/v8/routes?${params}`, { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`routes ${res.status}`);
    const data = await res.json();
    const route = data.routes?.[0];
    if (!route?.sections?.length) return json({ error: 'No hemos encontrado una ruta para este camión entre esos dos puntos.', session }, 422);

    const sections = route.sections;
    const points = sections.flatMap((s: { polyline: string }) => decodeFlexPolyline(s.polyline));
    const notices = [...new Set([
      ...(route.notices || []), ...sections.flatMap((s: { notices?: unknown[] }) => s.notices || []),
    ].map((n: { code?: string }) => NOTICES[n.code || '']).filter(Boolean))];
    return json({
      session,
      route: {
        from: from.label, to: to.label, via: via?.label || '',
        km: sections.reduce((t: number, s: { summary: { length: number } }) => t + s.summary.length, 0) / 1000,
        minutes: Math.round(sections.reduce((t: number, s: { summary: { duration: number } }) => t + s.summary.duration, 0) / 60),
        roads: [...new Set((route.routeLabels || []).map((l: { name?: { value?: string } }) => String(l.name?.value || '').slice(0, 40)).filter(Boolean))].slice(0, 3),
        notices,
        points: simplifyByDistance(points, 0.2).map(([a, b]) => [Math.round(a * 1e5) / 1e5, Math.round(b * 1e5) / 1e5]),
      },
    });
  } catch (error) {
    console.error('[ruta-camion] Error al calcular la ruta:', error);
    return json({ error: 'No hemos podido calcular la ruta ahora mismo. Prueba otra vez en un momento.', session }, 502);
  }
};
