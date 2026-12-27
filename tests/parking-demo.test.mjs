// 26/12/2026: las páginas de parkings (índice y provincias) llevan a la demo y a gestión de flotas.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

for (const page of ['index', '[provincia]']) test(`parkings (${page}): apartado de flotas con sus dos botones`, () => {
 const source = readFileSync(new URL(`../src/pages/parking-camiones/${page}.astro`, import.meta.url), 'utf8');
 const block = source.slice(source.indexOf('<h2>¿Gestionas una flota de camiones?</h2>'));
 assert.match(block, /<a class="button" href="\/solicitar-demo\/">Solicitar demo gratuita<\/a>/);
 assert.match(block, /<a class="button secondary" href="\/software-gestion-flotas\/">/);
});
