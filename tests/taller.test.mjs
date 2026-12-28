// Inscripción al taller: sin red ni datos reales. Resend, HubSpot y Turnstile son simulados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
import * as taller from '../src/lib/taller.mjs';

const source = stripTypeScriptTypes(readFileSync(new URL('../src/pages/api/taller.ts', import.meta.url), 'utf8'))
 .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]@\/lib\/[^'"]+['"];?/g, '')
 .replaceAll('import.meta.env', '__env').replaceAll('export const ', 'const ') + '\nglobalThis.POST = POST;';
const form = (extra = {}) => ({company: 'Transportes Ficticios', name: 'Ana Prueba', phone: '600 000 000', email: 'ana@example.com', people: 2, mode: 'presencial', news: false, startedAt: '1', turnstileToken: 'ok', website: '', ...extra});

function setup({contacts = [], hubspotDown = false, confirmationDown = false} = {}) {
 const emails = [];
 const fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  if (url.includes('resend')) {
   if (confirmationDown && body.to[0] !== 'hola@gauna.es') return new Response('{}', {status: 500});
   emails.push(body); return new Response('{"id":"1"}');
  }
  if (hubspotDown) return new Response('{}', {status: 403});
  if (url.endsWith('/search')) {
   const {propertyName, value} = body.filterGroups[0].filters[0];
   return new Response(JSON.stringify({results: contacts.filter((c) => propertyName === 'email' ? c.properties.email === value : c.properties.message?.includes(value))}));
  }
  if (init.method === 'PATCH') { Object.assign(contacts.find((c) => url.endsWith(`/${c.id}`)).properties, body.properties); return new Response('{}'); }
  const contact = {id: String(contacts.length + 1), properties: body.properties}; contacts.push(contact);
  return new Response(JSON.stringify(contact));
 };
 const context = {...taller, Request, Response, AbortSignal, Error, fetch, console: {error() {}}, process: {env: {}},
  __env: {RESEND_API_KEY: 'x', HUBSPOT_TOKEN: 'x'}, getClientIp: () => '', isHoneypotFilled: (d) => Boolean(d.website), isTooFast: () => false,
  checkRateLimit: () => ({allowed: true}), isBlockedEmailDomain: () => false, verifyTurnstile: async (t) => Boolean(t)};
 vm.runInNewContext(source, context);
 return {emails, contacts, post: (data) => context.POST({request: new Request('https://example.com', {method: 'POST', body: JSON.stringify(data)})})};
}

test('cada aviso lleva el recuento de personas y de regalos', async () => {
 const s = setup();
 assert.equal((await s.post(form())).status, 200);
 await s.post(form({email: 'b@example.com', people: 3}));
 await s.post(form({email: 'c@example.com', people: 1, mode: 'online'}));
 const last = s.emails.filter((m) => m.to[0] === 'hola@gauna.es').at(-1).html;
 assert.match(last, /Van 5 personas en la sala y 1 en directo, de 3 inscripciones\. Regalos a preparar: 13/);
});
test('apuntarse dos veces con el mismo email corrige, no duplica', async () => {
 const s = setup();
 await s.post(form()); await s.post(form({people: 4}));
 assert.match(s.emails.at(-2).html, /Van 4 personas en la sala/);
 assert.equal(s.contacts.length, 1);
});
test('la confirmación llega al asistente con el número de personas', async () => {
 const s = setup(); await s.post(form());
 const mail = s.emails.at(-1);
 assert.deepEqual([...mail.to], ['ana@example.com']); assert.match(mail.html, /30 de enero de 2027/); assert.match(mail.html, /Personas:<\/strong> 2/);
});
test('si falla HubSpot, el aviso sale y avisa de que falta el recuento', async () => {
 const s = setup({hubspotDown: true});
 assert.equal((await s.post(form())).status, 200); assert.match(s.emails[0].html, /apúntala a mano/);
});
test('si falla la confirmación, la plaza sigue guardada y se dice', async () => {
 assert.deepEqual(await (await setup({confirmationDown: true}).post(form())).json(), {success: true, confirmationSent: false});
});
test('rechaza datos incompletos, sin verificación o con marcado HTML sin escapar', async () => {
 const s = setup();
 for (const bad of [{email: ''}, {email: 'x'}, {people: 0}, {people: 99}, {people: 1.5}, {phone: '12'}]) assert.equal((await s.post(form(bad))).status, 400);
 assert.equal((await s.post(form({turnstileToken: ''}))).status, 403);
 assert.equal(s.emails.length, 0);
 await s.post(form({company: '<b>x</b>'})); assert.doesNotMatch(s.emails[0].html, /<b>x/);
});
