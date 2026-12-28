import type { APIRoute } from 'astro';
import { verifyTurnstile, checkRateLimit, isBlockedEmailDomain, isHoneypotFilled, isTooFast, getClientIp } from '@/lib/security';
import { TALLER, parseSignup, placeText, saveSignup } from '@/lib/taller.mjs';

export const prerender = false;

const RESEND_API_KEY = import.meta.env.RESEND_API_KEY;
const CONTACT_TO_EMAIL = import.meta.env.CONTACT_TO_EMAIL || 'hola@gauna.es';
const FROM_EMAIL = 'Gauna <formularios@gauna.es>';
const HUBSPOT_TOKEN = import.meta.env.HUBSPOT_TOKEN || (typeof process !== 'undefined' ? process.env.HUBSPOT_TOKEN : undefined);

const json = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});
const esc = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }) as Record<string, string>)[char]);

async function sendEmail(message: Record<string, unknown>) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ from: FROM_EMAIL, ...message }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}`);
}

export const POST: APIRoute = async ({ request }) => {
  const ip = getClientIp(request);
  let data: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'Solicitud no válida.' }, 400);
    data = body as Record<string, unknown>;
  } catch {
    return json({ error: 'Solicitud no válida.' }, 400);
  }
  if (isHoneypotFilled(data)) return json({ success: true });
  if (isTooFast(typeof data.startedAt === 'string' || typeof data.startedAt === 'number' ? data.startedAt : undefined)) {
    return json({ error: 'Espera unos segundos y vuelve a enviar el formulario.' }, 400);
  }
  if (!checkRateLimit(ip).allowed) return json({ error: 'Demasiados intentos. Espera unos minutos.' }, 429);

  const { signup, error } = parseSignup(data);
  if (!signup) return json({ error }, 400);
  if (isBlockedEmailDomain(signup.email)) return json({ error: 'Usa un email permanente, por favor.' }, 400);
  if (!RESEND_API_KEY) return json({ error: 'El servicio de correo no está disponible.' }, 503);
  if (!(await verifyTurnstile(typeof data.turnstileToken === 'string' ? data.turnstileToken.slice(0, 2048) : '', ip))) {
    return json({ error: 'La verificación anti-spam ha caducado. Complétala de nuevo y reintenta.' }, 403);
  }

  // HubSpot da el recuento; si falla, el aviso sale igual y dice que falta sumar esta inscripción.
  let count = 'No se ha podido calcular el recuento. Esta inscripción no está en HubSpot: apúntala a mano.';
  if (HUBSPOT_TOKEN) {
    try {
      const total = await saveSignup({
        fetch: (url: string, init: RequestInit) => fetch(url, { ...init, signal: AbortSignal.timeout(8000) }),
        token: HUBSPOT_TOKEN, signup,
      });
      count = `Van ${total.inPerson} personas en la sala y ${total.online} en directo, de ${total.companies} inscripciones. Regalos a preparar: ${total.gifts} (${TALLER.giftsExtra} de reserva incluidos).`;
    } catch (err) {
      console.error('[API taller] HubSpot:', err instanceof Error ? err.message : 'UnknownError');
    }
  }

  const mode = signup.mode === 'online' ? 'En directo por internet' : 'En persona';
  const rows = [['Empresa', signup.company], ['Nombre', signup.name], ['Teléfono', signup.phone], ['Email', signup.email],
    ['Asistentes', signup.people], ['Cómo viene', mode], ['Quiere recibir información de Gauna', signup.news ? 'Sí' : 'No']];
  try {
    await sendEmail({
      to: [CONTACT_TO_EMAIL], reply_to: signup.email,
      subject: `Inscripción al taller: ${signup.company}, ${signup.people} ${signup.people === 1 ? 'persona' : 'personas'}`,
      html: `<p><strong>${esc(count)}</strong></p><table cellpadding="6" cellspacing="0">${rows.map(([label, value]) => `<tr><td><strong>${esc(label)}</strong></td><td>${esc(value)}</td></tr>`).join('')}</table>`,
    });
  } catch (err) {
    console.error('[API taller] Aviso no enviado:', err instanceof Error ? err.message : 'UnknownError');
    return json({ error: 'No hemos podido confirmar la inscripción.' }, 502);
  }

  // La plaza ya está registrada: si falla la confirmación al asistente, no se le pide repetir.
  let confirmationSent = true;
  try {
    const where = signup.mode === 'online' ? 'Por internet. Te enviaremos el enlace unos días antes.' : placeText();
    await sendEmail({
      to: [signup.email], reply_to: CONTACT_TO_EMAIL,
      subject: `Plaza reservada: taller de IA para transporte, ${TALLER.dateLong}`,
      html: `<p>Hola, ${esc(signup.name.split(/\s+/)[0])}:</p><p>Tu plaza en el taller «${esc(TALLER.title)}» está reservada.</p>
<p><strong>Día:</strong> ${esc(TALLER.dateLong)}<br><strong>Hora:</strong> ${esc(TALLER.schedule)}<br><strong>Lugar:</strong> ${esc(where)}<br><strong>Personas:</strong> ${signup.people}</p>
<p>Trae el móvil con batería: vas a practicar con él. Es gratis.</p>
<p><a href="https://gauna.es/media/dossier-taller-ia.pdf">Ver el programa del taller</a></p>
<p>Si al final no puedes venir o cambia el número de personas, contesta a este correo y lo ajustamos.</p><p>Un saludo,<br>El equipo de Gauna<br>624 067 213</p>`,
    });
  } catch (err) {
    confirmationSent = false;
    console.error('[API taller] Confirmación no enviada:', err instanceof Error ? err.message : 'UnknownError');
  }
  return json({ success: true, confirmationSent });
};

export const GET: APIRoute = async () => json({ error: 'Método no permitido. Usa POST.' }, 405);
