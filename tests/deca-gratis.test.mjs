// Alta del plan «DeCA gratis» (18/12/2026). Ejecuta la ruta real con Turnstile y TransGest simulados:
// sin red, sin credenciales y con datos ficticios.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const apiSource = stripTypeScriptTypes(read('src/pages/api/deca-gratis.ts'))
  .replace(/import\s*\{[\s\S]*?\}\s*from\s*['"]@\/lib\/security['"];?/, '')
  .replaceAll('import.meta.env', '__env')
  .replaceAll('export const ', 'const ')
  + '\nglobalThis.routes = { POST };';
const fixture = () => ({
  empresa: 'Transportes Ficticios, S.L.', nif: 'B12345674', domicilio: 'Calle Inventada 1', cp: '28000', poblacion: 'Madrid',
  email: 'prueba@example.com', acepta_condiciones: true, website: '', turnstileToken: 'test-token', startedAt: String(Date.now() - 10000),
});

function api(options = {}) {
  const calls = [];
  const context = {
    Request, Response, AbortSignal, Error, JSON, String,
    __env: options.env || {},
    process: { env: {} },
    console: { error() {}, warn() {} },
    getClientIp: () => 'test-only-ip',
    isHoneypotFilled: (data) => Boolean(data.website),
    isTooFast: () => Boolean(options.tooFast),
    checkRateLimit: () => ({ allowed: !options.limited, retryAfter: 60 }),
    isBlockedEmailDomain: (email) => email.endsWith('@mailinator.com'),
    verifyTurnstile: async (token) => Boolean(token) && !options.invalidToken,
    fetch: async (url, init) => {
      calls.push({ url, headers: init.headers, body: JSON.parse(init.body) });
      if (options.networkError) throw new Error('Mock network failure');
      const r = options.backend || { status: 200, body: { ok: true, mensaje: 'x' } };
      return new Response(JSON.stringify(r.body), { status: r.status });
    },
  };
  vm.runInNewContext(apiSource, context, { filename: 'deca-gratis.ts', timeout: 2000 });
  return {
    calls,
    post: async (data) => {
      const res = await context.routes.POST({ request: new Request('https://example.com/api/deca-gratis', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }) });
      return { status: res.status, body: await res.json() };
    },
  };
}

test('DeCA gratis: pasa el alta a TransGest y responde sin revelar si ya existía', async () => {
  const a = api({ env: { DECA_SIGNUP_SECRET: 'test-only-secret' } });
  const r = await a.post(fixture());
  assert.equal(r.status, 200);
  assert.equal(r.body.success, true);
  assert.match(r.body.message, /correo para elegir tu contraseña/);
  assert.equal(a.calls.length, 1);
  assert.equal(a.calls[0].url, 'https://api.transgest.app/api/v1/deca-gratis/alta');
  assert.equal(a.calls[0].headers['x-deca-signup-secret'], 'test-only-secret');
  assert.deepEqual(Object.keys(a.calls[0].body).sort(), ['acepta_condiciones', 'cp', 'domicilio', 'email', 'empresa', 'nif', 'poblacion']);
  assert.equal(a.calls[0].body.acepta_condiciones, true);
});

test('DeCA gratis: bots (honeypot o envío instantáneo) no crean nada', async () => {
  for (const options of [{}, { tooFast: true }]) {
    const a = api(options);
    const r = await a.post(options.tooFast ? fixture() : { ...fixture(), website: 'spam' });
    assert.equal(r.status, 200);
    assert.equal(a.calls.length, 0);
  }
});

test('DeCA gratis: sin Turnstile, con límite o correo temporal no llama a TransGest', async () => {
  let a = api({ invalidToken: true }); assert.equal((await a.post(fixture())).status, 403); assert.equal(a.calls.length, 0);
  a = api({ limited: true }); assert.equal((await a.post(fixture())).status, 429); assert.equal(a.calls.length, 0);
  a = api(); const r = await a.post({ ...fixture(), email: 'x@mailinator.com' });
  assert.equal(r.status, 400); assert.equal(r.body.field, 'email'); assert.equal(a.calls.length, 0);
});

test('DeCA gratis: un dato mal escrito vuelve con el campo; un fallo de TransGest no se da por bueno', async () => {
  let a = api({ backend: { status: 400, body: { error: 'El CIF / NIF no es válido: el dígito o la letra de control no cuadran. Revísalo.', field: 'nif' } } });
  let r = await a.post(fixture());
  assert.equal(r.status, 400); assert.equal(r.body.field, 'nif'); assert.match(r.body.error, /NIF/);
  a = api({ backend: { status: 500, body: { error: 'boom' } } });
  r = await a.post(fixture()); assert.equal(r.status, 502); assert.notEqual(r.body.success, true);
  a = api({ networkError: true });
  r = await a.post(fixture()); assert.equal(r.status, 502);
});

test('DeCA gratis: la página no promete un DeCA «válido» u «homologado» y no toca /software-deca/', () => {
  const page = read('src/pages/generar-deca-gratis/index.astro');
  // Solo lo que ve el visitante: sin los comentarios del código.
  assert.doesNotMatch(page.replace(/<script[\s\S]*?<\/script>/g, '').replace(/^\s*\/\/.*$/gm, ''), /\bv[aá]lido\b|homologad/i);
  assert.match(page, /20 DeCA al mes/);
  assert.match(page, /\/api\/deca-gratis/);
});
