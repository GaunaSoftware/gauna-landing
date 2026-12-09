// Node >=22.13. Pruebas del chat de TranIA sin red ni claves: la IA, Resend y HubSpot van simulados.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';
import * as chat from '../src/lib/sales-chat.mjs';
import { salesTiers, moneyFrom } from '../src/config/commerce.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('la ficha del asistente lleva los mismos precios que la web', () => {
 const prompt = chat.systemPrompt();
 for (const tier of salesTiers) {
  assert.ok(prompt.includes(`TransGest ${tier.name}`), tier.name);
  assert.ok(prompt.includes(moneyFrom(tier.from)), `${tier.name} ${moneyFrom(tier.from)}`);
 }
 assert.ok(prompt.includes(moneyFrom(salesTiers.find((t) => t.fixed).annual)), 'precio anual del Autónomo');
 assert.match(prompt, /nunca inventes clientes, testimonios/i);
 assert.match(prompt, /asistente con inteligencia artificial/i);
 // Sin fechas ni datos variables: la caché del prompt depende de que sea siempre igual.
 assert.equal(chat.systemPrompt(), prompt);
});

test('separa los botones del texto y descarta acciones desconocidas', () => {
 const r = chat.parseReply('Te encaja el plan Go.\nACCIONES: demo, llamar, borrar_todo, Autónomo, precios');
 assert.equal(r.text, 'Te encaja el plan Go.');
 assert.deepEqual(r.actions, ['demo', 'llamar', 'autonomo']);
 assert.deepEqual(chat.parseReply('Hola').actions, []);
});

test('limpia el historial y exige que termine en el visitante', () => {
 assert.ok(chat.sanitizeHistory('x').error);
 assert.ok(chat.sanitizeHistory([{ role: 'assistant', text: 'hola' }]).error);
 assert.ok(chat.sanitizeHistory([{ role: 'user', text: 'a' }, { role: 'user', text: 'b' }]).error);
 const ok = chat.sanitizeHistory([{ role: 'assistant', text: 'saludo' }, { role: 'user', text: 'x'.repeat(5000) }]);
 assert.equal(ok.messages.length, 1);
 assert.equal(ok.messages[0].content.length, chat.MAX_MESSAGE_CHARS);
 assert.equal(ok.turns, 1);
});

test('la sesión firmada caduca y no se puede falsificar', () => {
 const t0 = Date.now();
 const s = chat.createSession('secreto', t0);
 assert.ok(chat.verifySession('secreto', s, t0 + 1000));
 assert.ok(!chat.verifySession('otro', s, t0 + 1000));
 assert.ok(!chat.verifySession('secreto', s, t0 + chat.SESSION_HOURS * 3600 * 1000 + 1));
 assert.ok(!chat.verifySession('secreto', s.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), t0));
 assert.ok(!chat.verifySession('', s, t0));
});

test('pregunta a Haiku con el prompt en caché y esfuerzo bajo', async () => {
 const calls = [];
 const client = { messages: { create: async (p) => { calls.push(p); return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Go desde 99 €.\nACCIONES: demo' }] }; } } };
 const r = await chat.askAssistant({ client, messages: [{ role: 'user', content: '¿Precio?' }], page: '/software-deca/' });
 assert.deepEqual(r, { text: 'Go desde 99 €.', actions: ['demo'] });
 assert.equal(calls[0].model, 'claude-haiku-5-5');
 assert.equal(calls[0].output_config.effort, 'low');
 assert.equal(calls[0].system[0].cache_control.type, 'ephemeral');
 assert.match(calls[0].messages.at(-1).content, /gauna\.es\/software-deca\//);
 const refused = await chat.askAssistant({ client: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } }, messages: [{ role: 'user', content: 'x' }] });
 assert.deepEqual(refused.actions, ['persona']);
});

// Ruta /api/chat ejecutada de verdad con dependencias simuladas, como en contact-forms.test.mjs.
const routeSource = stripTypeScriptTypes(read('src/pages/api/chat.ts'))
 .replace(/import\s+Anthropic\s+from\s*['"]@anthropic-ai\/sdk['"];?/, '')
 .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]@\/lib\/security['"];?/, '')
 .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]@\/lib\/hubspot\.mjs['"];?/, '')
 .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]@\/lib\/sales-chat\.mjs['"];?/, '')
 .replaceAll('import.meta.env', '__env')
 .replaceAll('export const ', 'const ')
 + '\nglobalThis.routes = { POST, GET };';

function route({ env = { ANTHROPIC_API_KEY: 'test-only', RESEND_API_KEY: 'test-only', HUBSPOT_TOKEN: 'test-only' }, turnstile = true } = {}) {
 const sent = { emails: [], leads: [], ai: [] };
 const context = {
  ...chat, Request, Response, AbortSignal, Error, JSON, Date, Map, Math, Number, String, Boolean, Array, Object, RegExp, Buffer,
  __env: env, process: { env: {} }, console: { error() {}, warn() {} },
  Anthropic: class { constructor() { this.messages = { create: async (p) => { sent.ai.push(p); return { stop_reason: 'end_turn', content: [{ type: 'text', text: p.max_tokens === 400 ? 'Resumen breve.' : 'Hola, te ayudo.\nACCIONES: demo' }] }; } }; } },
  verifyTurnstile: async (token) => turnstile && Boolean(token),
  getClientIp: () => 'test-ip',
  isBlockedEmailDomain: (e) => e.endsWith('@mailinator.com'),
  sendLeadToHubspot: async ({ lead }) => { sent.leads.push(lead); return {}; },
  fetch: async (url, init) => { sent.emails.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ id: 'x' }), { status: 200 }); },
 };
 vm.createContext(context);
 vm.runInContext(routeSource, context);
 const post = (body) => context.routes.POST({ request: new Request('https://gauna.es/api/chat', { method: 'POST', body: JSON.stringify(body) }) }).then(async (r) => ({ status: r.status, data: await r.json() }));
 return { post, sent };
}

test('sin clave de IA la ruta responde que no está disponible', async () => {
 const { post } = route({ env: {} });
 assert.equal((await post({ action: 'message' })).status, 503);
});

test('el primer mensaje exige la verificación anti-spam y luego basta la sesión', async () => {
 const { post, sent } = route();
 const blocked = await post({ action: 'message', history: [{ role: 'user', text: 'hola' }] });
 assert.equal(blocked.status, 403);
 assert.equal(blocked.data.needsVerification, true);
 const first = await post({ action: 'message', turnstileToken: 'ok', page: '/blog/', history: [{ role: 'user', text: 'hola' }] });
 assert.equal(first.status, 200);
 assert.equal(first.data.reply, 'Hola, te ayudo.');
 assert.deepEqual(first.data.actions, ['demo']);
 const second = await post({ action: 'message', session: first.data.session, history: [{ role: 'user', text: 'hola' }, { role: 'assistant', text: 'Hola' }, { role: 'user', text: '¿precio?' }] });
 assert.equal(second.status, 200);
 assert.equal(sent.ai.length, 2);
});

test('las conversaciones muy largas se cortan sin llamar a la IA', async () => {
 const { post, sent } = route();
 const history = [];
 for (let i = 0; i <= chat.MAX_TURNS; i++) history.push({ role: 'user', text: `p${i}` }, { role: 'assistant', text: `r${i}` });
 history.pop();
 const r = await post({ action: 'message', turnstileToken: 'ok', history });
 assert.equal(r.status, 200);
 assert.deepEqual(r.data.actions, ['llamar', 'demo']);
 assert.equal(sent.ai.length, 0);
});

test('el contacto pide casilla y datos, avisa por correo y va a HubSpot como chat', async () => {
 const { post, sent } = route();
 const base = { action: 'lead', turnstileToken: 'ok', name: 'Prueba Automática', company: 'Empresa de prueba', contact: '600 000 000', page: '/software-deca/', history: [{ role: 'user', text: 'Tengo 6 camiones' }, { role: 'assistant', text: 'Te encaja Go' }] };
 assert.equal((await post({ ...base, consent: false })).status, 400);
 assert.equal((await post({ ...base, consent: true, contact: '12' })).status, 400);
 assert.equal((await post({ ...base, consent: true, contact: 'x@mailinator.com' })).status, 400);
 const ok = await post({ ...base, consent: true });
 assert.equal(ok.status, 200);
 assert.equal(sent.emails.length, 1);
 assert.deepEqual(sent.emails[0].body.to, ['hola@gauna.es']);
 assert.match(sent.emails[0].body.html, /Resumen breve\./);
 assert.match(sent.emails[0].body.html, /Visitante: Tengo 6 camiones/);
 assert.equal(sent.leads.length, 1);
 assert.equal(sent.leads[0].type, 'chat');
 assert.equal(sent.leads[0].phone, '600 000 000');
 assert.equal(sent.leads[0].sourcePage, '/software-deca/');
});

test('el chat sale en todas las páginas salvo el pago y el tarificador', () => {
 const layout = read('src/layouts/BaseLayout.astro');
 assert.match(layout, /showSalesChat && <SalesChat \/>/);
 assert.match(layout, /transgest\\\/contratar\|tarificador/);
 const component = read('src/components/SalesChat.astro');
 assert.match(component, /Asistente con IA/);
 assert.match(component, /ANTHROPIC_API_KEY/);
 assert.doesNotMatch(component, /document\.cookie/);
});
