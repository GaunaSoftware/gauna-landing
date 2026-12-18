import type { APIRoute } from 'astro';
import {
  verifyTurnstile,
  checkRateLimit,
  isBlockedEmailDomain,
  isHoneypotFilled,
  isTooFast,
  getClientIp,
} from '@/lib/security';

// Alta del plan «DeCA gratis» de TransGest (18/12/2026). La web no guarda nada: comprueba el antispam y
// pasa los datos a TransGest, que crea la cuenta y envía el correo para elegir la contraseña.
// TransGest responde lo mismo si el correo o el NIF ya tenían cuenta, para no revelarlo.
export const prerender = false;

const env = { ...import.meta.env, ...(typeof process !== 'undefined' ? process.env : {}) } as Record<string, string | undefined>;
const API_URL = String(env.TRANSGEST_API_URL || 'https://api.transgest.app').replace(/\/+$/, '');
const OK_MESSAGE = 'Si los datos son correctos, en unos minutos te llega un correo para elegir tu contraseña.';
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request);
  let data: Record<string, unknown>;
  try { data = await request.json(); } catch { return json({ error: 'No hemos podido leer el formulario. Recarga la página e inténtalo de nuevo.' }, 400); }

  // Bots: misma respuesta que un alta buena, sin crear nada.
  if (isHoneypotFilled(data) || isTooFast(data.startedAt as string)) return json({ success: true, message: OK_MESSAGE });

  const rateLimit = checkRateLimit(ip);
  if (!rateLimit.allowed) {
    return json({ error: 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.' }, 429, { 'Retry-After': String(rateLimit.retryAfter || 600) });
  }
  if (!(await verifyTurnstile(data.turnstileToken as string, ip))) {
    return json({ error: 'La verificación anti-spam no ha pasado. Recarga la página e inténtalo de nuevo.' }, 403);
  }

  const alta = {
    empresa: text(data.empresa, 150),
    nif: text(data.nif, 20),
    domicilio: text(data.domicilio, 200),
    cp: text(data.cp, 10),
    poblacion: text(data.poblacion, 100),
    email: text(data.email, 180).toLowerCase(),
    acepta_condiciones: data.acepta_condiciones === true,
  };
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(alta.email) && isBlockedEmailDomain(alta.email)) {
    return json({ error: 'Usa un correo permanente, por favor. No aceptamos correos temporales.', field: 'email' }, 400);
  }

  try {
    const response = await fetch(`${API_URL}/api/v1/deca-gratis/alta`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.DECA_SIGNUP_SECRET ? { 'x-deca-signup-secret': env.DECA_SIGNUP_SECRET } : {}),
      },
      body: JSON.stringify(alta),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => null) as { ok?: boolean; error?: string; field?: string; message?: string } | null;
    if (response.ok && result?.ok === true) return json({ success: true, message: OK_MESSAGE });
    // Un dato mal escrito (NIF, correo…): TransGest dice cuál y la web lo señala en el formulario.
    if (response.status === 400 && result?.error) return json({ error: result.error, field: result.field || null }, 400);
    if (response.status === 429) return json({ error: 'Ahora mismo hay muchas altas. Inténtalo de nuevo en unos minutos.' }, 429);
    console.error('[API deca-gratis] TransGest respondió', response.status);
    return json({ error: 'No hemos podido crear la cuenta ahora mismo.' }, 502);
  } catch (error) {
    console.error('[API deca-gratis] Error:', error instanceof Error ? error.message : error);
    return json({ error: 'No hemos podido crear la cuenta ahora mismo.' }, 502);
  }
};
