// 03/12/2026: home comercial, cuatro tarifas con precio «desde» y tarificador privado.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {salesTiers, transgestPriceFrom, commercePlan, moneyFrom} from '../src/config/commerce.mjs';
import {tarificadorCatalog as catalog} from '../src/config/tarificador-catalog.mjs';
import {quote, parseEuros, euros} from '../src/lib/tarificador.mjs';
import {tarificadorAccess} from '../src/lib/tarificador-auth.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const walk = (dir) => readdirSync(dir).flatMap((name) => { const p = join(dir, name); return statSync(p).isDirectory() ? walk(p) : [p]; });
const srcFiles = walk(new URL('src', root).pathname);

test('four public tiers: Autónomo fixed at 49 €, the rest «desde», only Pro Intelligence recommended', () => {
 assert.deepEqual(salesTiers.map((t) => t.id), ['autonomo', 'go', 'pro', 'intelligence']);
 const autonomo = salesTiers[0];
 assert.equal(autonomo.fixed, true);
 assert.equal(autonomo.from, 4900);
 assert.equal(autonomo.from, commercePlan('autonomo').monthly, 'Autónomo shows the price that is charged online');
 assert.equal(autonomo.annual, commercePlan('autonomo').annual);
 assert.equal(salesTiers.filter((t) => t.fixed).length, 1);
 assert.equal(salesTiers[1].from, transgestPriceFrom, 'The «desde» of Go is the one already published in the FAQ');
 assert.deepEqual(salesTiers.filter((t) => t.highlight).map((t) => t.name), ['Pro Intelligence']);
 assert.equal(moneyFrom(4900), '49 €');
});

test('the pricing component takes every amount from the config', () => {
 const source = read('src/components/PricingTiers.astro');
 assert.match(source, /salesTiers/);
 assert.match(source, /moneyFrom\(tier\.from\)/);
 assert.doesNotMatch(source, /\b(49|169|349|479)\s*€/);
 assert.match(source, /href: '\/transgest\/autonomo\/'/);
 for (const id of ['go', 'pro', 'intelligence']) assert.ok(source.includes(`/solicitar-demo/?plan=${id}`));
});

test('home sells TransGest: one H1, demo and prices first, no product ecosystem', () => {
 const home = read('src/pages/index.astro');
 assert.equal((home.match(/<h1\b/g) || []).length, 1);
 assert.match(home, /<PricingTiers \/>/);
 assert.match(home, /href="\/solicitar-demo\/"/);
 assert.match(home, /href="#precios"/);
 assert.match(home, /'@type': 'AggregateOffer'/);
 assert.doesNotMatch(home, /ecosistema|MarGest|AirGest|StorefrontContent/i);
});

test('navigation: «Precios» instead of a products tab', () => {
 const header = read('src/components/Header.astro');
 assert.match(header, /href: '\/transgest\/precios\/', label: 'Precios'/);
 assert.doesNotMatch(header, /label: 'Planner'/);
 for (const file of srcFiles) assert.doesNotMatch(readFileSync(file, 'utf8'), /Otros productos|href="\/#productos"/, file);
});

test('tarificador: list prices, annual −15 %, integration and extras', () => {
 const go = quote(catalog, {plan: 'go', origin: 'directa', billing: 'annual'});
 assert.equal(go.subscription.annual, 172380);
 assert.equal(go.oneOffTotal, 150000);
 assert.equal(go.firstPayment.net, 172380 + 150000);
 assert.equal(go.firstYear.vat, Math.round((172380 + 150000) * 0.21));

 const proCanal = quote(catalog, {plan: 'pro', origin: 'canal', billing: 'monthly', integration: false, storageBlocks: 2});
 assert.equal(proCanal.subscription.monthly, 53900);
 assert.equal(proCanal.oneOffTotal, 0);
 assert.equal(proCanal.extrasMonthly, 7800);
 assert.equal(proCanal.firstYear.net, (53900 + 7800) * 12);
 assert.equal(proCanal.annualSaving, 53900 * 12 - 549780);

 const intelligence = quote(catalog, {plan: 'intelligence', origin: 'directa', billing: 'monthly', aiBlocks: 2, integrationAmount: '900'});
 assert.equal(intelligence.subscription.monthly, 47900);
 assert.deepEqual(intelligence.oneOff, [{concept: 'Integración estándar', amount: 0, included: true}]);
 assert.equal(intelligence.extrasMonthly, 9800);

 const go2 = quote(catalog, {plan: 'go', aiBlocks: 3});
 assert.equal(go2.extrasMonthly, 0, 'Extra AI blocks only exist with Pro Intelligence');

 const autonomo = quote(catalog, {plan: 'autonomo', billing: 'annual', aiBlocks: 2, storageBlocks: 2});
 assert.equal(autonomo.subscription.annual, 49900);
 assert.equal(autonomo.extrasMonthly + autonomo.oneOffTotal, 0);

 const discounted = quote(catalog, {plan: 'pro', discount: '10', integrationAmount: '1.200,50', customLines: [{concept: 'Móviles', amount: '300', recurring: false}, {concept: 'Soporte', amount: '20', recurring: true}, {concept: '', amount: '99'}]});
 assert.equal(discounted.subscription.monthly, 31410);
 assert.equal(discounted.oneOffTotal, 120050 + 30000);
 assert.equal(discounted.extrasMonthly, 2000);

 assert.equal(parseEuros('1500.5'), 150050);
 assert.equal(parseEuros('1.500,50 €'), 150050);
 assert.equal(parseEuros('-3'), 0);
 assert.equal(euros(172380), '1.723,80 €');
});

test('every catalog annual price is twelve months minus 15 %', () => {
 for (const plan of catalog.plans.filter((p) => p.id !== 'autonomo')) {
  for (const origin of ['directa', 'canal']) {
   const {monthly, annual} = plan.prices[origin];
   assert.equal(annual, Math.round(monthly * 12 * 0.85), `${plan.id} ${origin}`);
  }
 }
});

test('tarificador access: hidden without credentials, Basic auth otherwise', () => {
 const req = (auth) => new Request('https://gauna.es/tarificador/', {headers: auth ? {authorization: auth} : {}});
 const basic = (u, k) => 'Basic ' + Buffer.from(`${u}:${k}`).toString('base64');
 const env = {TARIFICADOR_USUARIO: 'comercial', TARIFICADOR_CLAVE: 'una-clave-larga-123'};
 assert.equal(tarificadorAccess(req(basic('comercial', 'x')), {}), 'disabled');
 assert.equal(tarificadorAccess(req(), {...env, TARIFICADOR_CLAVE: 'corta'}), 'disabled');
 assert.equal(tarificadorAccess(req(), env), 'denied');
 assert.equal(tarificadorAccess(req(basic('comercial', 'mala')), env), 'denied');
 assert.equal(tarificadorAccess(req(basic('otro', env.TARIFICADOR_CLAVE)), env), 'denied');
 assert.equal(tarificadorAccess(req('Bearer abc'), env), 'denied');
 assert.equal(tarificadorAccess(req(basic('comercial', env.TARIFICADOR_CLAVE)), env), 'ok');
});

test('tarificador stays private: server-rendered, noindex, unlinked, catalog only on the server', () => {
 const page = read('src/pages/tarificador/index.astro');
 assert.match(page, /export const prerender = false;/);
 assert.match(page, /name="robots" content="noindex, nofollow, noarchive"/);
 assert.match(page, /status: 404/);
 assert.match(page, /status: 401/);
 const importers = srcFiles.filter((file) => /from ['"][^'"]*tarificador-catalog/.test(readFileSync(file, 'utf8')));
 assert.deepEqual(importers.map((f) => f.split('/src/')[1]), ['pages/tarificador/index.astro']);
 for (const file of ['src/lib/tarificador.mjs', 'src/lib/tarificador-client.mjs']) {
  const source = read(file);
  assert.doesNotMatch(source, /\b(16900|25900|34900|53900|47900|95900|150000)\b/, file + ' must not embed internal prices');
  assert.doesNotMatch(source, /fetch\(|localStorage|sessionStorage|XMLHttpRequest|sendBeacon/, file + ' must not send or store data');
  assert.doesNotMatch(source, /config\/commerce/, file);
 }
 for (const file of srcFiles.filter((f) => !f.includes('/tarificador'))) assert.doesNotMatch(readFileSync(file, 'utf8'), /href="\/tarificador/, file);
 assert.match(read('astro.config.mjs'), /!pathname\.startsWith\('\/tarificador\/'\)/, 'Excluded from the sitemap');
});
