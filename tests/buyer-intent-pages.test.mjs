// 06/12/2026: páginas de intención de compra. Comprueba enlaces, preguntas frecuentes y que no
// se prometa lo que TransGest no ofrece. No demuestra posiciones en Google.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const routeExists = (href) => {
  const route = href.replace(/[#?].*$/, '').replace(/^\/+|\/+$/g, '');
  return [`src/pages/${route}.astro`, `src/pages/${route}/index.astro`, `src/content/${route}.md`].some((p) => existsSync(resolve(root, p)));
};
const pages = ['programa-gestion-transporte-pymes', 'software-gestion-flotas', 'software-transporte-grupaje', 'software-transporte-frigorifico'];

for (const slug of pages) {
  const source = read(`src/pages/${slug}/index.astro`);
  test(`${slug}: plantilla de función, canonical propio y enlaces que existen`, () => {
    assert.match(source, /import FeaturePage from '@components\/FeaturePage\.astro'/);
    assert.ok(source.includes(`path="/${slug}/"`));
    assert.match(source, /title="[^"]{20,70}"/);
    const description = source.match(/description="([^"]+)"/)[1];
    assert.ok(description.length >= 110 && description.length <= 170, `${slug}: descripción de ${description.length} caracteres`);
    for (const [, href] of source.matchAll(/href: '([^']+)'/g)) assert.ok(routeExists(href), `${slug}: ${href}`);
    assert.ok((source.match(/question: '/g) || []).length >= 4, 'Al menos 4 preguntas frecuentes');
  });
  test(`${slug}: sin promesas que la web no respalda`, () => {
    assert.doesNotMatch(source, /en 1 minuto|gratis para siempre|validez legal garantizada|ahorro garantizado|GPS en tiempo real/i);
  });
  test(`${slug}: enlazada desde el pie, llms.txt y con fecha en el sitemap`, () => {
    assert.ok(read('src/components/Footer.astro').includes(`'/${slug}/'`));
    assert.ok(read('public/llms.txt').includes(`https://gauna.es/${slug}/`));
    assert.ok(read('astro.config.mjs').includes(`['/${slug}/', '2026-12-06']`));
  });
}

test('TMS frente a Excel: enlaces internos existen y llevan a la página de pymes', () => {
  const source = read('src/content/blog/tms-frente-a-excel-transporte.md');
  const links = [...source.matchAll(/\]\((\/[^)]+)\)/g)].map((m) => m[1]);
  for (const href of ['/blog/que-es-un-tms-transporte/', '/programa-gestion-transporte-pymes/', '/solicitar-demo/', '/transgest/precios/']) assert.ok(links.includes(href), href);
  for (const href of links) assert.ok(routeExists(href), href);
  assert.doesNotMatch(source, /^# /m);
});
