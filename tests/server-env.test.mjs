// Las claves privadas se leen al ejecutarse y nunca quedan escritas en el código generado (Astro 6 o posterior).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { privateEnvPlugin, readPrivateEnvAtRuntime } from '../src/lib/server-env.mjs';

test('las claves privadas se leen de process.env, también con nombre variable o copiando todas', () => {
  assert.equal(readPrivateEnvAtRuntime('const k = import.meta.env.RESEND_API_KEY;'), 'const k = process.env.RESEND_API_KEY;');
  assert.equal(readPrivateEnvAtRuntime('import.meta.env[name]'), 'process.env[name]');
  assert.equal(readPrivateEnvAtRuntime('{...import.meta.env, ...process.env}'), '{...process.env, ...process.env}');
});

test('las variables públicas y las propias de Astro no cambian', () => {
  for (const code of ['import.meta.env.PUBLIC_TURNSTILE_SITE_KEY', 'import.meta.env.DEV', 'import.meta.env.SITE']) {
    assert.equal(readPrivateEnvAtRuntime(code), code);
  }
});

test('solo actúa sobre el código propio que se ejecuta en el servidor', () => {
  const plugin = privateEnvPlugin(), code = 'import.meta.env.RESEND_API_KEY';
  assert.equal(plugin.transform(code, '/web/src/lib/a.ts', { ssr: true }).code, 'process.env.RESEND_API_KEY');
  assert.equal(plugin.transform(code, '/web/src/lib/a.ts', { ssr: false }), undefined);
  assert.equal(plugin.transform(code, '/web/node_modules/x/a.js', { ssr: true }), undefined);
});
