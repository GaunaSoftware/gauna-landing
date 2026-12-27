// Cada librería lleva su huella y viene del almacén oficial de npm: así `npm ci` rechaza una copia cambiada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { packages } = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const libraries = Object.entries(packages).filter(([path, entry]) => path && !entry.link && !entry.inBundle);

test('todas las librerías tienen huella y vienen de registry.npmjs.org', () => {
  assert.ok(libraries.length > 100);
  const wrong = libraries.filter(([, entry]) => !/^sha512-/.test(entry.integrity || '') || !String(entry.resolved || '').startsWith('https://registry.npmjs.org/'));
  assert.deepEqual(wrong.map(([path]) => path), []);
});
