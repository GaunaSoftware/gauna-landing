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

test('four public tiers: Autónomo fixed at 49 €, the rest «desde» with a full-plan price', () => {
 assert.deepEqual(salesTiers.map((t) => t.id), ['autonomo', 'go', 'pro', 'intelligence']);
 const autonomo = salesTiers[0];
 assert.equal(autonomo.fixed, true);
 assert.equal(autonomo.from, 4900);
 assert.equal(autonomo.from, commercePlan('autonomo').monthly, 'Autónomo shows the price that is charged online');
 assert.equal(autonomo.annual, commercePlan('autonomo').annual);
 assert.equal(salesTiers.filter((t) => t.fixed).length, 1);
 // 03/12/2026: Go 99/169, Pro 279/349, Pro Intelligence 379/479 (desde / completo).
 assert.deepEqual(salesTiers.slice(1).map((t) => [t.from, t.full]), [[9900, 16900], [27900, 34900], [37900, 47900]]);
 assert.equal(salesTiers[1].from, transgestPriceFrom, 'The «desde» of Go is the published one');
 assert.deepEqual(salesTiers.filter((t) => t.highlight).map((t) => t.name), ['Pro Intelligence']);
 assert.equal(moneyFrom(4900), '49\u00a0€');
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

test('tarificador: base, blocks, full plan, annual −15 %, integration and extras', () => {
 const go = quote(catalog, {plan: 'go', billing: 'monthly'});
 assert.equal(go.list.monthly, 9900);
 assert.equal(go.oneOffTotal, 150000);

 const goBlocks = quote(catalog, {plan: 'go', blocks: ['portal', 'comercial']});
 assert.equal(goBlocks.list.monthly, 9900 + 2500 + 2500);
 assert.equal(goBlocks.full, false);

 // Todos los bloques sueltos = plan completo, al precio del completo.
 const goAll = quote(catalog, {plan: 'go', blocks: ['portal', 'colaboradores', 'comercial']});
 assert.equal(goAll.full, true);
 assert.equal(goAll.list.monthly, 16900);

 const proThree = quote(catalog, {plan: 'pro', blocks: ['taller', 'almacen', 'nominas']});
 assert.equal(proThree.list.monthly, 27900 + 7500);
 assert.equal(proThree.fullIsCheaper, true, 'Warn when the full plan is cheaper than the chosen blocks');

 const intelligence = quote(catalog, {plan: 'intelligence', full: true, billing: 'annual', storageBlocks: 2});
 assert.equal(intelligence.list.monthly, 47900);
 assert.equal(intelligence.subscription.annual, Math.round(47900 * 12 * 0.85));
 assert.deepEqual(intelligence.oneOff, [{concept: 'Integración estándar', amount: 0, included: true}]);
 assert.equal(intelligence.extrasMonthly, 7800);
 assert.equal(intelligence.firstPayment.net, Math.round(47900 * 12 * 0.85) + 7800);

 const intelligenceBase = quote(catalog, {plan: 'intelligence', full: false});
 assert.equal(intelligenceBase.list.monthly, 37900);
 assert.equal(intelligenceBase.oneOffTotal, 150000, 'Integration is only included in the full plan');

 const autonomo = quote(catalog, {plan: 'autonomo', billing: 'annual', full: true, storageBlocks: 2});
 assert.equal(autonomo.subscription.annual, 49900);
 assert.equal(autonomo.full, false);
 assert.equal(autonomo.extrasMonthly + autonomo.oneOffTotal, 0);

 const discounted = quote(catalog, {plan: 'pro', full: true, discount: '10', integrationAmount: '1.200,50', customLines: [{concept: 'Móviles', amount: '300', recurring: false}, {concept: 'Soporte', amount: '20', recurring: true}, {concept: '', amount: '99'}]});
 assert.equal(discounted.subscription.monthly, 31410);
 assert.equal(discounted.oneOffTotal, 120050 + 30000);
 assert.equal(discounted.extrasMonthly, 2000);

 assert.equal(parseEuros('1500.5'), 150050);
 assert.equal(parseEuros('1.500,50 €'), 150050);
 assert.equal(parseEuros('-3'), 0);
 assert.equal(euros(172380), '1.723,80\u00a0€');
});

test('catalog matches the public tiers and every full plan is cheaper than its blocks added up', () => {
 for (const tier of salesTiers) {
  const plan = catalog.plans.find((p) => p.id === tier.id);
  assert.equal(plan.base, tier.from, tier.id);
  assert.equal(plan.full, tier.full ?? null, tier.id);
  if (plan.full && plan.blocks.length) assert.ok(plan.base + plan.blocks.reduce((s, b) => s + b.monthly, 0) > plan.full, tier.id);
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

test('demo booking: only valid https links, hidden while empty, no third-party scripts', async () => {
 const {demoBookingUrl, DEMO_BOOKING_URL} = await import('../src/config/public-site.mjs');
 assert.equal(demoBookingUrl(''), '');
 assert.equal(demoBookingUrl('javascript:alert(1)'), '');
 assert.equal(demoBookingUrl('http://calendly.com/gauna/demo'), '');
 assert.equal(demoBookingUrl('https://calendly.com/gauna/demo'), 'https://calendly.com/gauna/demo');
 assert.equal(demoBookingUrl(), demoBookingUrl(DEMO_BOOKING_URL));
 const component = read('src/components/DemoBooking.astro');
 assert.match(component, /target="_blank" rel="noopener noreferrer"/);
 assert.doesNotMatch(component, /<script|assets\.calendly\.com/);
});

test('03/12/2026: every block costs 25 € and each plan includes its storage', () => {
 for (const plan of catalog.plans) for (const block of plan.blocks) assert.equal(block.monthly, 2500, block.id);
 assert.deepEqual(catalog.plans.map((p) => p.storageIncludedGb), [5, 25, 100, 200]);
 assert.equal(catalog.extras.storage.monthly, 3900);
});

test('03/12/2026: Go includes 3 office users, each extra one 10 €/month; other plans ignore extra users', () => {
 assert.equal(catalog.extras.user.monthly, 1000);
 assert.deepEqual(catalog.plans.filter((p) => p.includedUsers).map((p) => [p.id, p.includedUsers]), [['go', 3]]);
 const go = quote(catalog, {plan: 'go', full: true, extraUsers: 4, integration: false});
 assert.equal(go.extrasMonthly, 4000);
 assert.equal(go.firstYear.net, (16900 + 4000) * 12);
 assert.equal(quote(catalog, {plan: 'pro', extraUsers: 4}).extrasMonthly, 0);
});

test('herramientas: cláusula de gasóleo (RDL 9/2026) y coste por kilómetro', async () => {
 const {fuelRevision, fuelCoefficient, costPerKm} = await import('../src/lib/transport-tools.mjs');
 assert.equal(fuelCoefficient('a', 0.84), 0.3);
 assert.equal(fuelCoefficient('a', 0.85), 0.4);
 assert.equal(fuelCoefficient('a', 1.40), 0.5);
 assert.equal(fuelCoefficient('d', 1.95), 0.3);
 const up = fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.400', preTaxAtTransport: '0.900'});
 assert.ok(up.applies);
 assert.ok(Math.abs(up.G - 7.6923) < 1e-3);
 assert.ok(Math.abs(up.delta - 1000 * 0.4 * up.G / 100) < 1e-9);
 const small = fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.330', preTaxAtTransport: '0.900'});
 assert.equal(small.applies, false); assert.equal(small.delta, 0);
 assert.equal(fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.330', preTaxAtTransport: '0.900', continuous: true}).applies, true);
 assert.equal(fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.330', preTaxAtTransport: '0.900', threshold: 2}).applies, true);
 assert.equal(fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.330', preTaxAtTransport: '0.900', threshold: 9}).threshold, 5, 'The agreed threshold can only be lower than 5 %');
 const down = fuelRevision({vehicle: 'b', price: '500', fuelAtContract: '1.500', fuelAtTransport: '1.400', preTaxAtTransport: '0.800'});
 assert.ok(down.applies && down.delta < 0 && down.C === 0.2);
 const km = costPerKm({purchase: '130000', residual: '30000', years: '5', driver: '40000', km: '100000', consumption: '30', fuelPrice: '1.2', tyres: '0.04', days: '200', margin: '10'});
 assert.equal(km.fixedTotal, 20000 + 40000);
 assert.ok(Math.abs(km.variablePerKm - (0.36 + 0.04)) < 1e-9);
 assert.ok(Math.abs(km.perKm - (0.6 + 0.4)) < 1e-9);
 assert.ok(Math.abs(km.priceWithMargin - 1 / 0.9) < 1e-9);
 assert.equal(km.perDay, (60000 + 0.4 * 100000) / 200);
 assert.equal(costPerKm({km: '0'}).ok, false);
});

test('herramientas: tiempos de conducción (561/2006), palets por camión y rentabilidad de un porte', async () => {
 const {drivingTime, hours, palletsFit, tripProfit} = await import('../src/lib/transport-tools.mjs');
 assert.equal(hours('4:30'), 4.5); assert.equal(hours('4,5'), 4.5); assert.equal(hours(''), 0);
 const d = drivingTime({today: '6:30', extensionsUsed: 1, week: '38', previousWeek: '45', sinceBreak: '3:15'});
 assert.equal(d.dailyLimit, 10); assert.equal(d.leftToday, 3.5); assert.equal(d.leftWithoutExtension, 2.5); assert.equal(d.untilBreak, 1.25);
 assert.equal(drivingTime({today: '6', extensionsUsed: 2, week: '30', previousWeek: '0', sinceBreak: '0'}).leftToday, 3, 'No more 10-hour days left');
 assert.equal(drivingTime({today: '2', week: '54', previousWeek: '0'}).leftToday, 2, 'Weekly 56 h limit');
 const f = drivingTime({today: '2', week: '40', previousWeek: '49'});
 assert.equal(f.leftToday, 1); assert.equal(f.limitedBy, 'fortnight');
 assert.equal(drivingTime({sinceBreak: '4:30'}).breakNow, true);
 assert.equal(palletsFit({length: 13.6, width: 2.45, palletLength: 1.2, palletWidth: 0.8, gap: 0.05}).floor, 33);
 assert.equal(palletsFit({length: 13.6, width: 2.45, palletLength: 1.2, palletWidth: 0.8}).floor, 34);
 assert.equal(palletsFit({length: 13.6, width: 2.45, palletLength: 1.2, palletWidth: 1.0, gap: 0.05}).floor, 26);
 const w = palletsFit({length: 13.6, width: 2.45, palletLength: 1.2, palletWidth: 0.8, gap: 0.05, layers: 2, palletWeight: 600, maxPayload: 24000});
 assert.equal(w.stacked, 66); assert.equal(w.byWeight, 40); assert.equal(w.total, 40);
 const t = tripProfit({price: 900, loadedKm: 500, emptyKm: 150, costPerKm: 1.1, tolls: 40, targetMargin: 10});
 assert.ok(Math.abs(t.cost - 755) < 1e-9 && Math.abs(t.profit - 145) < 1e-9);
 assert.ok(Math.abs(t.minPrice - 755 / 0.9) < 1e-9);
 assert.ok(tripProfit({price: 500, loadedKm: 500, costPerKm: 1.1}).profit < 0);
 const {FREE_TOOLS} = await import('../src/config/tools.mjs');
 assert.equal(FREE_TOOLS.length, 5);
});
