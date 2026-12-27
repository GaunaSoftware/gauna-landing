// 26/12/2026: enfoque «TMS con IA». Comprueba que la página se encuentra, que no pisa al artículo de IA
// y que no se promete lo que TransGest no tiene listo. No demuestra posiciones en Google.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const page = read('src/pages/tms-con-ia/index.astro');

test('página propia: título, descripción y enlaces que existen', () => {
  assert.match(page, /title="TMS potenciado con IA: software de transporte \| TransGest"/);
  const description = page.match(/description="([^"]+)"/)[1];
  assert.ok(description.length >= 110 && description.length <= 170, `descripción de ${description.length} caracteres`);
  for (const [, href] of page.matchAll(/href: '([^']+)'/g)) {
    const route = href.replace(/^\/+|\/+$/g, '');
    assert.ok([`src/pages/${route}.astro`, `src/pages/${route}/index.astro`, `src/content/${route}.md`].some((p) => existsSync(resolve(root, p))), href);
  }
});

test('se llega desde portada, TransGest, artículo de IA, pie, llms.txt y sitemap', () => {
  for (const file of ['src/pages/index.astro', 'src/pages/transgest/index.astro', 'src/components/storefront/product.html', 'src/content/blog/ia-transporte-como-prepararse.md', 'src/pages/blog/[...slug].astro', 'src/components/Footer.astro', 'public/llms.txt', 'astro.config.mjs']) {
    assert.ok(read(file).includes('/tms-con-ia/'), file);
  }
});

test('la portada suma la IA sin perder «software de gestión de transporte»', () => {
  assert.match(read('src/pages/index.astro'), /const pageTitle = 'Software de gestión de transporte con IA \| TransGest';/);
});

test('dice en qué tarifa está y no promete lo que no está listo', () => {
  assert.match(page, /La Bandeja IA de pedidos es solo de Pro Intelligence/);
  const visible = page.slice(page.indexOf('const tasks'), page.indexOf('<style>'));
  assert.doesNotMatch(visible, /optimiza(r|ción de)? (las )?rutas|WhatsApp|planificación automática|sin errores|100 ?%/i);
});
