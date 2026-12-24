// 23/12/2026: páginas de Planner y demo para almacenes. Sin red real: correo, antispam y HubSpot simulados.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import vm from 'node:vm';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

function api() {
 const emails = [], leads = [];
 const source = stripTypeScriptTypes(read('src/pages/api/contact.ts'))
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]@\/lib\/(security|hubspot\.mjs)['"];?/g, '')
  .replaceAll('import.meta.env', '__env').replaceAll('export const ', 'const ') + '\nglobalThis.routes = {POST};';
 const context = {
  Request, Response, AbortSignal, Error, console: {error() {}},
  __env: {RESEND_API_KEY: 'solo-prueba', HUBSPOT_TOKEN: 'solo-prueba'},
  getClientIp: () => 'ip', isHoneypotFilled: () => false, isTooFast: () => false,
  checkRateLimit: () => ({allowed: true}), isBlockedEmailDomain: () => false, verifyTurnstile: async () => true,
  sendLeadToHubspot: async ({lead}) => { leads.push(lead); },
  fetch: async (url, init) => { emails.push(JSON.parse(init.body)); return new Response(JSON.stringify({id: 'x'})); },
 };
 vm.runInNewContext(source, context);
 const post = (data) => context.routes.POST({request: new Request('https://example.com', {method: 'POST', body: JSON.stringify(data)})});
 return {emails, leads, post};
}
// Ejecuta el script real de la página con un formulario simulado y devuelve lo que envía.
async function submitted(fields) {
 const script = read('src/pages/planner/solicitar-demo/index.astro').match(/<script>([\s\S]*?)<\/script>/)[1];
 const node = () => ({classList: {add() {}, remove() {}}, querySelector: () => node(), scrollIntoView() {}, disabled: false});
 let listener, sent;
 const source = {value: ''};
 const form = {...node(), reportValidity: () => true, addEventListener: (_, fn) => { listener = fn; },
  querySelector: (selector) => selector === 'input[name="sourcePage"]' ? source : selector.startsWith('#') || selector.startsWith('[data') ? node() : null};
 vm.runInNewContext(stripTypeScriptTypes(script), {
  Error, URL, document: {referrer: 'https://gauna.es/planner/almacen-materiales-construccion/', querySelector: () => form, getElementById: node},
  window: {location: {origin: 'https://gauna.es'}},
  FormData: class { get(name) { return name === 'sourcePage' ? source.value : fields[name] ?? null; } },
  fetch: async (_, init) => { sent = JSON.parse(init.body); return new Response(JSON.stringify({success: true})); },
 });
 form.querySelector = ((original) => (selector) => /name="(email|phone)"/.test(selector) ? {value: 'x', setCustomValidity() {}} : original(selector))(form.querySelector);
 await listener({preventDefault() {}});
 return sent;
}
const fields = {name: 'Prueba', company: 'Almacén de prueba', phone: '600000000', profile: 'Almacén de materiales de construcción', warehouses: '2-3', references: '500-2000', why: 'Controlar palés', turnstileToken: 't'};

test('demo de Planner: el formulario se envía sin vehículos y la API lo acepta', async () => {
 const payload = await submitted(fields);
 assert.equal('vehicles' in payload, false);
 assert.equal(payload.sourcePage, '/planner/almacen-materiales-construccion/');
 const server = api();
 assert.equal((await server.post(payload)).status, 200);
 const [{html}] = server.emails;
 assert.match(html, /Planner · Almacén de materiales de construcción/);
 assert.match(html, /Número de almacenes: 2-3/);
 assert.match(html, /Artículos distintos: 500-2000/);
 assert.match(html, /Controlar palés/);
 assert.match(server.leads[0].profile, /^Planner/);
});

test('demo de Planner: el tipo de almacén es obligatorio en la página', () => {
 const page = read('src/pages/planner/solicitar-demo/index.astro');
 assert.match(page, /name="profile" required/);
 assert.doesNotMatch(page, /name="vehicles"/);
});

test('Planner no promete lo que el programa no hace ni usuarios ilimitados', () => {
 for (const path of ['src/pages/planner/index.astro', 'src/pages/planner/almacen-materiales-construccion/index.astro', 'src/pages/planner/solicitar-demo/index.astro']) {
  const page = read(path).replace(/^\s*\/\/.*$/gm, '');
  for (const claim of [/usuarios ilimitados/i, /sin límite de usuarios/i, /TransGest Planner/, /mostrador/i, /comerciales/i, /tono|calibre/i, /ver[i*]+factu/i, /Komplete|Planner (Go|Pro|Max)/]) assert.doesNotMatch(page, claim, `${path}: ${claim}`);
 }
});

test('las páginas de Planner llevan a la demo de almacenes', () => {
 assert.match(read('src/pages/planner/index.astro'), /\/planner\/solicitar-demo\//);
 assert.match(read('src/components/FeaturePage.astro'), /\/planner\/solicitar-demo\//);
 assert.match(read('src/pages/planner/index.astro'), /\/planner\/almacen-materiales-construccion\//);
});
