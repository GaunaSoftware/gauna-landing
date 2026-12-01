import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {commercePlan,onlineFor,stripePrice} from '../src/config/commerce.mjs';

test('Plan Autónomo (26/11/2026): 49 €/mes o 499 €/año, alta y pago solo por la web', () => {
  const plan = commercePlan('autonomo');
  assert.equal(plan.monthly, 4900); assert.equal(plan.annual, 49900); assert.equal(plan.selfService, true);
  assert.equal(onlineFor(plan), true);
  for (const id of ['go', 'pro', 'intelligence', 'planner']) assert.equal(onlineFor(commercePlan(id)), false, id);
  assert.equal(stripePrice({}, 'autonomo', 'monthly'), 'price_1UgBDoHon812eU3aYq5EEK5z');
  assert.equal(stripePrice({}, 'autonomo', 'annual'), 'price_1UgBDoHon812eU3aqS3ew0Mi');
});

test('Página del plan Autónomo: precio visible, límites, soporte con IA y botón de contratar', () => {
  const page = readFileSync(new URL('../src/pages/transgest/autonomo.astro', import.meta.url), 'utf8');
  assert.match(page, /\/transgest\/contratar\/\?plan=autonomo/);
  assert.match(page, /Hasta 3 vehículos y 2 usuarios/);
  assert.match(page, /inteligencia artificial/);
  const checkout = readFileSync(new URL('../src/pages/transgest/contratar/index.astro', import.meta.url), 'utf8');
  assert.match(checkout, /!onlinePayments&&!onlineFor\(commercePlan\(requested\)\)/);
});
