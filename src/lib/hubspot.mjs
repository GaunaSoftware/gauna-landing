// Envío de una oferta del tarificador a HubSpot (CRM gratuito): empresa, contacto, negocio y nota con el desglose.
// Solo se usa en el servidor, con el token de una app privada de HubSpot (HUBSPOT_TOKEN en Vercel, Production).
// Recibe fetch por parámetro para poder probarlo sin llamar a HubSpot.
import {euros} from './tarificador.mjs';

const API = 'https://api.hubapi.com';
const text = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const amount = (cents) => (cents / 100).toFixed(2);

export class HubspotError extends Error {
 constructor(message, status) { super(message); this.status = status; }
}

function client(fetchImpl, token) {
 return async (method, path, body) => {
  const response = await fetchImpl(API + path, {
   method,
   headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
   body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
  if (!response.ok) throw new HubspotError(data.message || `HubSpot respondió ${response.status}`, response.status);
  return data;
 };
}

async function findOne(call, object, property, value) {
 if (!value) return null;
 const found = await call('POST', `/crm/v3/objects/${object}/search`, {
  filterGroups: [{filters: [{propertyName: property, operator: 'EQ', value}]}],
  properties: [property], limit: 1,
 });
 return found.results?.[0]?.id || null;
}

/**
 * @param offer {client, contactName, contactEmail, contactPhone, q (resultado de quote), lines:[[concepto, importe]], validityDays, today: Date}
 * @returns {{dealId, companyId, contactId, url}}
 */
export async function sendOfferToHubspot({fetch: fetchImpl, token, stage = 'contractsent', offer}) {
 if (!token) throw new HubspotError('HubSpot no está configurado', 503);
 const call = client(fetchImpl, token);
 const company = text(offer.client, 120);
 if (!company) throw new HubspotError('Falta el nombre del cliente', 400);
 const email = text(offer.contactEmail, 160).toLowerCase();
 const {q} = offer;
 const plan = q.plan.name + (q.full ? ' completo' : '');

 // Empresa: se reutiliza si ya existe con el mismo nombre.
 let companyId = await findOne(call, 'companies', 'name', company);
 if (!companyId) companyId = (await call('POST', '/crm/v3/objects/companies', {properties: {name: company}})).id;

 // Contacto: por correo, si se ha indicado.
 let contactId = null;
 if (email || text(offer.contactName)) {
  contactId = await findOne(call, 'contacts', 'email', email);
  const [firstname, ...rest] = text(offer.contactName, 120).split(/\s+/);
  const properties = {company, ...(email && {email}), ...(firstname && {firstname}), ...(rest.length && {lastname: rest.join(' ')}), ...(text(offer.contactPhone) && {phone: text(offer.contactPhone, 40)})};
  if (contactId) await call('PATCH', `/crm/v3/objects/contacts/${contactId}`, {properties});
  else contactId = (await call('POST', '/crm/v3/objects/contacts', {properties})).id;
 }

 // Negocio: importe del primer año sin IVA; cierre previsto al terminar la validez de la oferta.
 const close = new Date(offer.today.getTime() + offer.validityDays * 86400000);
 const deal = await call('POST', '/crm/v3/objects/deals', {properties: {
  dealname: `${plan} · ${company}`,
  amount: amount(q.firstYear.net),
  pipeline: 'default',
  dealstage: stage,
  closedate: close.toISOString(),
 }});
 const dealId = deal.id;
 await call('PUT', `/crm/v4/objects/deals/${dealId}/associations/default/companies/${companyId}`);
 if (contactId) {
  await call('PUT', `/crm/v4/objects/deals/${dealId}/associations/default/contacts/${contactId}`);
  await call('PUT', `/crm/v4/objects/contacts/${contactId}/associations/default/companies/${companyId}`);
 }

 // Nota con el desglose para tenerlo a mano en la ficha del negocio.
 const rows = offer.lines.map(([c, v]) => `<tr><td>${esc(c)}</td><td style="text-align:right">${esc(v)}</td></tr>`).join('');
 const body = `<p><b>Propuesta ${esc(plan)}</b> (${q.billing === 'annual' ? 'pago anual' : 'pago mensual'}${q.discount ? `, descuento ${q.discount} %` : ''})</p>`
  + `<p>Primer año: ${esc(euros(q.firstYear.net))} + IVA · Renovación anual: ${esc(euros(q.renewal.net))} + IVA</p>`
  + `<table>${rows}</table>`;
 const note = await call('POST', '/crm/v3/objects/notes', {properties: {hs_timestamp: offer.today.toISOString(), hs_note_body: body}});
 await call('PUT', `/crm/v4/objects/notes/${note.id}/associations/default/deals/${dealId}`);

 let url = null;
 try {
  const account = await call('GET', '/account-info/v3/details');
  // Las cuentas alojadas en Europa usan app-eu1.hubspot.com.
  const domain = /^app(-[a-z0-9]+)?\.hubspot\.com$/.test(account.uiDomain || '') ? account.uiDomain : 'app.hubspot.com';
  if (account.portalId) url = `https://${domain}/contacts/${account.portalId}/record/0-3/${dealId}`;
 } catch { /* sin enlace directo: el negocio se ha creado igual */ }
 return {dealId, companyId, contactId, url};
}

/**
 * Solicitud de demo o mensaje de contacto de la web: contacto (por email si lo hay), empresa y nota con los datos
 * y la página de origen. No crea negocio: eso lo decide el comercial al cualificar el lead.
 * @param lead {type: 'demo'|'contact'|'chat', name, company, email, phone, vehicles, profile, topic, message, sourcePage, today: Date}
 * @returns {{contactId, companyId, noteId}}
 */
export async function sendLeadToHubspot({fetch: fetchImpl, token, lead}) {
 if (!token) throw new HubspotError('HubSpot no está configurado', 503);
 const call = client(fetchImpl, token);
 const isDemo = lead.type === 'demo';
 const isChat = lead.type === 'chat';
 const company = text(lead.company, 120);
 const email = text(lead.email, 160).toLowerCase();
 const phone = text(lead.phone, 40);
 const [firstname, ...rest] = text(lead.name, 120).split(/\s+/);
 const source = text(lead.sourcePage) || 'desconocida';

 // Contacto: se actualiza si ya existe con el mismo email; si no, se crea como lead nuevo.
 let contactId = await findOne(call, 'contacts', 'email', email);
 const properties = {...(company && {company}), ...(email && {email}), ...(firstname && {firstname}), ...(rest.length && {lastname: rest.join(' ')}), ...(phone && {phone})};
 if (contactId) await call('PATCH', `/crm/v3/objects/contacts/${contactId}`, {properties});
 else contactId = (await call('POST', '/crm/v3/objects/contacts', {properties: {...properties, lifecyclestage: 'lead', hs_lead_status: 'NEW'}})).id;

 let companyId = null;
 if (company) {
  companyId = await findOne(call, 'companies', 'name', company);
  if (!companyId) companyId = (await call('POST', '/crm/v3/objects/companies', {properties: {name: company}})).id;
  await call('PUT', `/crm/v4/objects/contacts/${contactId}/associations/default/companies/${companyId}`);
 }

 const rows = [
  ['Origen', isChat ? 'Chat de la web (TranIA)' : isDemo ? 'Solicitud de demo (web)' : 'Formulario de contacto (web)'],
  ['Página de origen', source],
  ...(lead.vehicles ? [['Número de vehículos', lead.vehicles]] : []),
  ...(lead.profile ? [['Tipo de empresa', lead.profile]] : []),
  ...(lead.topic ? [['Motivo', lead.topic]] : []),
 ].map(([label, value]) => `<tr><td><b>${esc(label)}</b></td><td>${esc(text(value, 300))}</td></tr>`).join('');
 const message = text(lead.message, 5000);
 const body = `<p><b>${isChat ? 'Nuevo contacto desde el chat' : isDemo ? 'Nueva solicitud de demo' : 'Nuevo contacto'} desde gauna.es</b></p><table>${rows}</table>`
  + (message ? `<p style="white-space:pre-wrap">${esc(message)}</p>` : '');
 const note = await call('POST', '/crm/v3/objects/notes', {properties: {hs_timestamp: lead.today.toISOString(), hs_note_body: body}});
 await call('PUT', `/crm/v4/objects/notes/${note.id}/associations/default/contacts/${contactId}`);
 if (companyId) await call('PUT', `/crm/v4/objects/notes/${note.id}/associations/default/companies/${companyId}`);
 return {contactId, companyId, noteId: note.id};
}
