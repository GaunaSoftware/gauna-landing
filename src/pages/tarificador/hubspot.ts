// Guarda en HubSpot la oferta del tarificador. Misma protección que la página (usuario y clave),
// y el importe se vuelve a calcular aquí con el catálogo del servidor: no se fía de lo que llega del navegador.
import type {APIRoute} from 'astro';
import {tarificadorCatalog as catalog} from '../../config/tarificador-catalog.mjs';
import {tarificadorAccess, privateHeaders} from '../../lib/tarificador-auth.mjs';
import {quote, quoteProblems, euros} from '../../lib/tarificador.mjs';
import {sendOfferToHubspot, HubspotError} from '../../lib/hubspot.mjs';

export const prerender = false;

const json = (body: Record<string, unknown>, status = 200) =>
 new Response(JSON.stringify(body), {status, headers: {...privateHeaders, 'Content-Type': 'application/json'}});

export const POST: APIRoute = async ({request}) => {
 const env = {...import.meta.env, ...process.env} as Record<string, string | undefined>;
 const access = tarificadorAccess(request, env);
 if (access === 'disabled') return json({error: 'No encontrado'}, 404);
 if (access === 'denied') return json({error: 'Acceso restringido'}, 401);

 let input: Record<string, any>;
 try { input = await request.json(); } catch { return json({error: 'Datos no válidos'}, 400); }
 if (!input || typeof input !== 'object') return json({error: 'Datos no válidos'}, 400);

 const problems = quoteProblems(catalog, input);
 if (problems.length) return json({error: problems.join(' ')}, 400);
 const q = quote(catalog, input);
 const lines: [string, string][] = [
  ...q.fees.map((f) => [`${f.concept} /mes`, euros(f.monthly)] as [string, string]),
  [q.billing === 'annual' ? `Total cuotas con pago anual (−${catalog.annualDiscount} %) /año` : 'Total cuotas /mes', euros(q.billing === 'annual' ? q.subscription.annual : q.subscription.monthly)],
  ...q.recurring.map((r) => [`${r.concept} /mes`, euros(r.monthly)] as [string, string]),
  ...q.oneOff.map((o) => [`${o.concept} (pago único)`, euros(o.amount)] as [string, string]),
 ];
 try {
  const result = await sendOfferToHubspot({
   fetch, token: env.HUBSPOT_TOKEN, stage: env.HUBSPOT_DEAL_STAGE || 'contractsent',
   offer: {client: input.client, contactName: input.contactName, contactEmail: input.contactEmail, contactPhone: input.contactPhone, q, lines, validityDays: catalog.validityDays, today: new Date()},
  });
  return json({ok: true, ...result});
 } catch (error) {
  const status = error instanceof HubspotError ? error.status : 502;
  const message = error instanceof HubspotError ? error.message : 'No se pudo conectar con HubSpot';
  return json({error: message}, status === 503 || status === 400 ? status : 502);
 }
};
