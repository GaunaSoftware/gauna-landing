// Chat de la web con TranIA (asistente de ventas). Dos acciones:
// - "message": contesta una pregunta. La primera vez exige la verificación anti-spam y devuelve una sesión
//   firmada de 2 horas; con ella el visitante sigue hablando sin repetirla.
// - "lead": el visitante deja sus datos («Que me llamen» / «Hablar con una persona»). Llega un aviso a
//   hola@gauna.es con el resumen y la conversación, y se guarda en HubSpot igual que los formularios.
// Sin ANTHROPIC_API_KEY el chat no se enseña en la web y esta ruta responde 503.
import type { APIRoute } from 'astro';
import Anthropic from '@anthropic-ai/sdk';
import { verifyTurnstile, getClientIp, isBlockedEmailDomain } from '@/lib/security';
import { sendLeadToHubspot } from '@/lib/hubspot.mjs';
import {
  askAssistant, summarize, sanitizeHistory, transcriptOf, createSession, verifySession, MAX_TURNS,
} from '@/lib/sales-chat.mjs';

export const prerender = false;

const env = (name: string) => import.meta.env[name] || (typeof process !== 'undefined' ? process.env[name] : undefined);
const ANTHROPIC_API_KEY = env('ANTHROPIC_API_KEY');
const SESSION_SECRET = env('CHAT_SESSION_SECRET') || ANTHROPIC_API_KEY;
const RESEND_API_KEY = env('RESEND_API_KEY');
const HUBSPOT_TOKEN = env('HUBSPOT_TOKEN');
const CONTACT_TO_EMAIL = env('CONTACT_TO_EMAIL') || 'hola@gauna.es';
const CONTACT_FROM_EMAIL = env('CONTACT_FROM_EMAIL') || 'TransGest <formularios@gauna.es>';

// Límite por IP propio del chat: una conversación normal son varios mensajes seguidos.
const hits = new Map<string, { count: number; start: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 30;
function allowed(ip: string) {
  const now = Date.now();
  if (hits.size > 2000) for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k);
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) { hits.set(ip, { count: 1, start: now }); return true; }
  entry.count += 1;
  return entry.count <= MAX_PER_WINDOW;
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c] as string));
const pageOf = (value: unknown) => { const p = clean(value, 200); return /^\/[a-z0-9\-/]*$/i.test(p) ? p : ''; };

let client: Anthropic | null = null;
const ai = () => (client ??= new Anthropic({ apiKey: ANTHROPIC_API_KEY, timeout: 25_000, maxRetries: 1 }));

export const POST: APIRoute = async ({ request }) => {
  if (!ANTHROPIC_API_KEY) return json({ error: 'El chat no está disponible. Escríbenos a hola@gauna.es.', unavailable: true }, 503);
  const ip = getClientIp(request);
  if (!allowed(ip)) return json({ error: 'Has enviado muchos mensajes seguidos. Espera unos minutos, por favor.' }, 429);

  let data: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Solicitud no válida.' }, 400);
    data = body as Record<string, unknown>;
  } catch {
    return json({ error: 'Solicitud no válida.' }, 400);
  }

  // Sesión: si no hay una válida, se pide la verificación anti-spam y se crea.
  let session = clean(data.session, 300);
  if (!verifySession(SESSION_SECRET, session)) {
    if (!(await verifyTurnstile(clean(data.turnstileToken, 2048), ip))) {
      return json({ error: 'Falta la verificación anti-spam. Espera un momento y vuelve a enviar.', needsVerification: true }, 403);
    }
    session = createSession(SESSION_SECRET);
  }
  const page = pageOf(data.page);

  try {
    if (data.action === 'lead') {
      const name = clean(data.name, 150);
      const company = clean(data.company, 200);
      const contact = clean(data.contact, 320);
      const email = /@/.test(contact) ? contact.toLowerCase() : '';
      const phone = email ? '' : contact;
      if (!name || !contact) return json({ error: 'Pon tu nombre y un teléfono o correo.', session }, 400);
      if (data.consent !== true) return json({ error: 'Marca la casilla de privacidad para poder contactarte.', session }, 400);
      if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || isBlockedEmailDomain(email))) return json({ error: 'Revisa el correo, por favor.', session }, 400);
      if (phone && phone.replace(/\D/g, '').length < 9) return json({ error: 'Revisa el teléfono, por favor.', session }, 400);
      if (!RESEND_API_KEY) return json({ error: 'No hemos podido enviarlo. Escríbenos a hola@gauna.es.', session }, 503);

      const reason = clean(data.reason, 40) === 'persona' ? 'Quiere hablar con una persona' : 'Quiere que le llamen';
      const transcript = transcriptOf(data.history);
      const summary = await summarize({ client: ai(), transcript });
      const subject = `Chat web: ${reason.toLowerCase()} · ${(company || name).replace(/[\r\n]/g, ' ')}`;
      const rows = [['Origen', 'Chat de la web (TranIA)'], ['Nombre', name], ['Empresa', company || '—'], ['Email', email || '—'], ['Teléfono', phone || '—'], ['Página', page || 'Desconocida'], ['Pide', reason]];
      const html = `<h2>${escapeHtml(subject)}</h2><table cellpadding="6" cellspacing="0">${rows.map(([l, v]) => `<tr><td><strong>${escapeHtml(l)}</strong></td><td>${escapeHtml(v)}</td></tr>`).join('')}</table>`
        + (summary ? `<h3>Resumen</h3><p>${escapeHtml(summary)}</p>` : '')
        + `<h3>Conversación</h3><p style="white-space:pre-wrap">${escapeHtml(transcript || '(sin mensajes)')}</p>`
        + `<hr><p style="font-size:12px;color:#64748b">Resumen hecho por IA a partir de la conversación. ${email ? 'Responde a este correo para contestar directamente.' : 'No ha dejado correo: llama al teléfono indicado.'}</p>`;
      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({ from: CONTACT_FROM_EMAIL, to: [CONTACT_TO_EMAIL], ...(email ? { reply_to: email } : {}), subject, html }),
      });
      if (!sent.ok) {
        console.error('[API chat] Resend rejected the lead:', sent.status);
        return json({ error: 'No hemos podido enviarlo. Inténtalo de nuevo o escribe a hola@gauna.es.', session }, 502);
      }
      if (HUBSPOT_TOKEN) {
        try {
          await sendLeadToHubspot({
            fetch: (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(8000) }),
            token: HUBSPOT_TOKEN,
            lead: { type: 'chat', name, company, email, phone, topic: reason, message: [summary && `Resumen: ${summary}`, transcript].filter(Boolean).join('\n\n'), sourcePage: page, today: new Date() },
          });
        } catch (error) {
          console.error('[API chat] HubSpot no ha guardado el lead:', error instanceof Error ? error.message : 'UnknownError');
        }
      }
      return json({ success: true, session });
    }

    const history = sanitizeHistory(data.history);
    if (history.error) return json({ error: history.error, session }, 400);
    if ((history.turns as number) > MAX_TURNS) {
      return json({ session, reply: 'Hemos hablado bastante y prefiero que lo veas con una persona de Gauna. Déjame tus datos y te llamamos, o reserva la demo.', actions: ['llamar', 'demo'] });
    }
    const reply = await askAssistant({ client: ai(), messages: history.messages, page });
    return json({ session, reply: reply.text, actions: reply.actions });
  } catch (error) {
    console.error('[API chat] Request failed:', error instanceof Error ? error.name : 'UnknownError');
    return json({ error: 'Ahora mismo no puedo contestar. Escríbenos a hola@gauna.es o al WhatsApp 624 067 213.', session }, 502);
  }
};

export const GET: APIRoute = async () => json({ error: 'Método no permitido. Usa POST.' }, 405);
