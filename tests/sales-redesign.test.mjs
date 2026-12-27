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

test('four public tiers: Autónomo fixed at 49 €, the rest only «desde» (no full-plan price on the web)', () => {
 assert.deepEqual(salesTiers.map((t) => t.id), ['autonomo', 'go', 'pro', 'intelligence']);
 const autonomo = salesTiers[0];
 assert.equal(autonomo.fixed, true);
 assert.equal(autonomo.from, 4900);
 assert.equal(autonomo.from, commercePlan('autonomo').monthly, 'Autónomo shows the price that is charged online');
 assert.equal(autonomo.annual, commercePlan('autonomo').annual);
 assert.equal(salesTiers.filter((t) => t.fixed).length, 1);
 // 04/12/2026: Go desde 99, Pro desde 179, Pro Intelligence desde 249. El completo no se publica.
 assert.deepEqual(salesTiers.slice(1).map((t) => t.from), [9900, 17900, 24900]);
 assert.ok(salesTiers.every((t) => t.full === undefined));
 for (const file of ['src/components/PricingTiers.astro', 'src/pages/index.astro', 'src/pages/transgest/precios.astro', 'src/pages/transgest/index.astro']) assert.doesNotMatch(read(file), /\.full\b|Completo:|229|399 €|499 €/, file);
 assert.equal(salesTiers[1].from, transgestPriceFrom, 'The «desde» of Go is the published one');
 assert.deepEqual(salesTiers.filter((t) => t.highlight).map((t) => t.name), ['Pro Intelligence']);
 assert.equal(moneyFrom(4900), '49\u00a0€');
});

test('the pricing component takes every amount from the config', () => {
 const source = read('src/components/PricingTiers.astro');
 assert.match(source, /salesTiers/);
 assert.match(source, /moneyFrom\(tier\.from\)/);
 assert.doesNotMatch(source, /\b(49|169|349|479)\s*€/);
 // 09/12/2026: los textos de cada plan viven en plan-details.mjs (también los usa el chat de TranIA).
 assert.match(source, /plan-details\.mjs/);
 const details = read('src/config/plan-details.mjs');
 assert.doesNotMatch(details, /\b(49|169|349|479)\s*€/);
 assert.match(details, /href: '\/transgest\/autonomo\/'/);
 for (const id of ['go', 'pro', 'intelligence']) assert.ok(details.includes(`/solicitar-demo/?plan=${id}`));
});

test('home: los dos programas al entrar y ningún precio (Hafssa 24/12/2026)', () => {
 // Sustituye a la home solo de TransGest con precios (03/12 y 06/12/2026): cada programa enseña su precio en su página.
 const home = read('src/pages/index.astro');
 assert.equal((home.match(/<h1\b/g) || []).length, 1);
 for (const href of ['/transgest/', '/transgest/precios/', '/planner/', '/planner/#precios']) assert.ok(home.includes(`'${href}'`), href);
 assert.doesNotMatch(home, /salesTiers|moneyFrom|AggregateOffer|\d\s*€/);
 assert.match(home, /href="\/transgest\/#como-funciona"/);
 assert.match(home, /href="\/solicitar-demo\/"/);
 assert.match(home, /href="\/planner\/solicitar-demo\/"/);
 assert.match(read('src/pages/transgest/precios.astro'), /PricingTiers/);
 assert.match(read('src/pages/planner/index.astro'), /id="precios"/);
 assert.doesNotMatch(home, /ecosistema|MarGest|AirGest|StorefrontContent/i);
});

test('navigation: TransGest and Planner; prices live inside each product', () => {
 const header = read('src/components/Header.astro');
 assert.match(header, /href: '\/transgest\/', label: 'TransGest'/);
 assert.match(header, /href: '\/planner\/', label: 'Planner'/);
 assert.doesNotMatch(header, /label: 'Precios'/);
 const product = read('src/components/ProductHeader.astro');
 assert.match(product, /href:'\/transgest\/precios\/',label:'Precios'/);
 assert.match(product, /href:'\/planner\/#precios',label:'Precio'/);
 for (const file of srcFiles) assert.doesNotMatch(readFileSync(file, 'utf8'), /Otros productos|href="\/#productos"/, file);
});

test('tarificador 04/12/2026: base con app incluida + módulos, implantación por flota, anual −10 %', () => {
 // Simulación de referencia: 110 camiones, Pro Intelligence + DeCA + contabilidad + taller, 1 jornada presencial.
 const intel = quote(catalog, {plan: 'intelligence', vehicles: 110, modules: ['deca', 'contabilidad', 'taller'], trainingDays: 1});
 assert.equal(intel.subscription.monthly, 24900 + 4900 + 3900 + 3900);
 assert.equal(intel.oneOffTotal, 150000 + 50000);
 assert.equal(intel.firstYear.net, 37600 * 12 + 200000);
 assert.equal(intel.renewal.net, 37600 * 12);
 const intelAnnual = quote(catalog, {plan: 'intelligence', billing: 'annual', vehicles: 110, modules: ['deca', 'contabilidad', 'taller'], trainingDays: 1});
 assert.equal(intelAnnual.subscription.annual, Math.round(37600 * 12 * 0.9));
 assert.equal(intelAnnual.firstPayment.net, Math.round(37600 * 12 * 0.9) + 200000);
 assert.equal(intel.growthBlocks, 0, '250 GB cover two years of 110 trucks');

 // Implantación según la flota y que se pueda ajustar o quitar.
 // 04/12/2026: implantación por plan (Go 750 €, Pro y Pro Intelligence 1.500 €); la formación presencial, 500 € por jornada, aparte.
 assert.equal(quote(catalog, {plan: 'go', vehicles: 5}).oneOffTotal, 75000);
 assert.equal(quote(catalog, {plan: 'go', vehicles: 110}).oneOffTotal, 75000);
 assert.equal(quote(catalog, {plan: 'pro', vehicles: 5}).oneOffTotal, 150000);
 assert.equal(quote(catalog, {plan: 'go', trainingDays: 1}).oneOffTotal, 75000 + 50000);
 assert.equal(quote(catalog, {plan: 'pro', trainingDays: 1}).oneOffTotal, 150000 + 50000);
 assert.equal(quote(catalog, {plan: 'pro', trainingDays: 1}).oneOff[1].concept, 'Formación presencial en vuestras instalaciones (1 jornada)');
 // 500 € cubren hasta 3 jornadas; desde la cuarta, 120 € por jornada.
 for (const days of [1, 2, 3]) assert.equal(quote(catalog, {plan: 'pro', trainingDays: days}).oneOffTotal, 150000 + 50000, `${days} jornadas`);
 assert.equal(quote(catalog, {plan: 'pro', trainingDays: 4}).oneOffTotal, 150000 + 50000 + 12000);
 assert.equal(quote(catalog, {plan: 'pro', trainingDays: 5}).oneOffTotal, 150000 + 50000 + 24000);
 // La app del chófer no se cobra y los chóferes no cuentan como usuarios.
 assert.ok(catalog.plans.every((p) => !p.pack));
 assert.equal(quote(catalog, {plan: 'pro', trainingDays: 0}).oneOffTotal, 150000);
 assert.equal(catalog.defaultTrainingDays, 1, 'La propuesta lleva una jornada presencial por defecto');
 assert.equal(quote(catalog, {plan: 'autonomo', trainingDays: 1}).oneOffTotal, 0, 'Autónomo: sin implantación ni formación');
 assert.equal(quote(catalog, {plan: 'go', vehicles: 21, setupAmount: '900'}).oneOffTotal, 90000);
 assert.equal(quote(catalog, {plan: 'go', vehicles: 21, setup: false}).oneOffTotal, 0);

 // Los módulos solo cuentan en los planes donde existen; los que están «por llegar» no se cobran.
 const go = quote(catalog, {plan: 'go', vehicles: 8, modules: ['grupajes', 'taller', 'ia_basica', 'rutas', 'ia_ilimitada', 'tacografo']});
 assert.deepEqual(go.modules.map((m) => m.id), ['tacografo', 'ia_basica', 'grupajes']);
 assert.equal(go.subscription.monthly, 9900 + 4900 + 2900 + 2900);
 // 05/12/2026: portal de cliente en la base; ADR y EDI incluidos: ya no son módulos.
 assert.ok(!catalog.modules.some((m) => ['portal', 'adr', 'edi'].includes(m.id)));
 assert.equal(quote(catalog, {plan: 'pro', modules: ['grupajes']}).modules.length, 0, 'Grupajes avanzados already in Pro');
 assert.equal(quote(catalog, {plan: 'intelligence', modules: ['ia_basica', 'ia_ilimitada']}).modules.map((m) => m.id).join(), 'ia_ilimitada');

 // La app del chófer va incluida: sin módulos, solo la cuota base.
 assert.equal(quote(catalog, {plan: 'pro', setup: false}).subscription.monthly, 17900);
 assert.ok(catalog.plans.every((p) => !p.pack));

 // Autónomo: 49 €, 499 € al año sin módulos, sin implantación; IA básica a 19 €.
 const autonomo = quote(catalog, {plan: 'autonomo', billing: 'annual', vehicles: 3, extraUsers: 4, storageBlocks: 0});
 assert.equal(autonomo.subscription.annual, 49900);
 assert.equal(autonomo.oneOffTotal + autonomo.users, 0);
 const autonomoIa = quote(catalog, {plan: 'autonomo', modules: ['ia_basica']});
 assert.equal(autonomoIa.subscription.monthly, 4900 + 1900);

 // Descuento comercial sobre las cuotas y conceptos propios.
 const discounted = quote(catalog, {plan: 'pro', vehicles: 10, discount: '10', customLines: [{concept: 'Migración', amount: '300', recurring: false}, {concept: 'Soporte', amount: '20', recurring: true}, {concept: '', amount: '99'}]});
 assert.equal(discounted.subscription.monthly, Math.round(17900 * 0.9));
 assert.equal(discounted.oneOffTotal, 150000 + 30000);
 assert.equal(discounted.customMonthly, 2000);

 assert.equal(parseEuros('1500.5'), 150050);
 assert.equal(parseEuros('1.500,50 €'), 150050);
 assert.equal(parseEuros('-3'), 0);
 assert.equal(euros(172380), '1.723,80\u00a0€');
});

test('tarificador: no deja emitir una propuesta que no cumple los límites del plan', async () => {
 const {quoteProblems} = await import('../src/lib/tarificador.mjs');
 assert.deepEqual(quoteProblems(catalog, {plan: 'autonomo', vehicles: 3, officeUsers: 3}), []);
 assert.match(quoteProblems(catalog, {plan: 'autonomo', vehicles: 4})[0], /hasta 3 vehículos/);
 assert.match(quoteProblems(catalog, {plan: 'autonomo', vehicles: 2, officeUsers: 4})[0], /hasta 3 usuarios/);
 assert.deepEqual(quoteProblems(catalog, {plan: 'go', vehicles: 500, officeUsers: 40}), [], 'Go: vehículos ilimitados y usuarios extra de pago');
 const client = read('src/lib/tarificador-client.mjs');
 assert.match(client, /\$\('print'\)\.disabled = problems\.length > 0/);
 assert.match(read('src/pages/tarificador/hubspot.ts'), /quoteProblems\(catalog, input\)/);
});

test('tarificador 04/12/2026: el plan completo hace de tope', () => {
 assert.deepEqual(catalog.plans.map((p) => p.decaIncluded), [60, 100, 150, 200]);
 assert.deepEqual(catalog.plans.map((p) => p.full ?? null), [null, 22900, 39900, 49900]);
 const all = (id) => catalog.modules.filter((m) => m.plans.includes(id) && !m.soon).map((m) => m.id);
 for (const id of ['go', 'pro', 'intelligence']) {
  const q = quote(catalog, {plan: id, modules: all(id), extraUsers: 1, storageBlocks: 1});
  const plan = catalog.plans.find((p) => p.id === id);
  assert.equal(q.full, true, id);
  assert.ok(q.looseMonthly > plan.full, id);
  assert.equal(q.subscription.monthly, plan.full + (plan.extraUsers ? 1000 : 0) + 4900, id);
 }
 const asked = quote(catalog, {plan: 'pro', full: true});
 assert.equal(asked.subscription.monthly, 39900);
 assert.ok(asked.modules.some((m) => m.id === 'nominas'));
 const few = quote(catalog, {plan: 'pro', modules: ['deca', 'taller']});
 assert.equal(few.full, false);
 assert.equal(few.subscription.monthly, 17900 + 4900 + 3900);
});

test('tarificador 25/12/2026: Fichajes, módulo extra de 29 € en Go, Pro y Pro Intelligence; Autónomo no lo tiene', () => {
 for (const [plan, base] of [['go', 9900], ['pro', 17900], ['intelligence', 24900]]) {
  const q = quote(catalog, {plan, modules: ['fichajes']});
  assert.deepEqual(q.modules.map((m) => m.id), ['fichajes'], plan);
  assert.equal(q.subscription.monthly, base + 2900, plan);
 }
 const autonomo = quote(catalog, {plan: 'autonomo', modules: ['fichajes']});
 assert.equal(autonomo.modules.length, 0);
 assert.equal(autonomo.subscription.monthly, 4900);
});

test('tarificador 04/12/2026: usuarios, almacenamiento y estimación de crecimiento', () => {
 assert.deepEqual(catalog.plans.map((p) => [p.id, p.includedUsers, p.storageIncludedGb]), [['autonomo', 3, 5], ['go', 5, 25], ['pro', 15, 100], ['intelligence', null, 250]]);
 assert.equal(catalog.extras.storage.monthly, 4900);
 const go = quote(catalog, {plan: 'go', vehicles: 110, extraUsers: 2, storageBlocks: 1, setup: false});
 assert.equal(go.subscription.monthly, 9900 + 2000 + 4900);
 assert.deepEqual(go.storage, {year1: {gb: 88, blocks: 1}, year2: {gb: 176, blocks: 2}});
 assert.equal(go.growthBlocks, 1);
 assert.equal(go.renewalWithGrowth, go.renewal.net + 4900 * 12);
 assert.equal(quote(catalog, {plan: 'intelligence', extraUsers: 9}).users, 0, 'Unlimited users: nothing to add');
});

test('HubSpot: empresa, contacto, negocio y nota con el desglose', async () => {
 const {sendOfferToHubspot} = await import('../src/lib/hubspot.mjs');
 const calls = [];
 let id = 100;
 const fakeFetch = async (url, init) => {
  const path = url.replace('https://api.hubapi.com', '');
  const body = init.body ? JSON.parse(init.body) : undefined;
  calls.push([init.method, path, body, init.headers.Authorization]);
  let data = {id: String(++id)};
  if (path.endsWith('/search')) data = {results: path.includes('companies') ? [{id: '7'}] : []};
  if (path === '/account-info/v3/details') data = {portalId: 555, uiDomain: 'app-eu1.hubspot.com'};
  return {ok: true, status: 200, json: async () => data};
 };
 const q = quote(catalog, {plan: 'intelligence', vehicles: 110, modules: ['deca'], trainingDays: 1});
 const result = await sendOfferToHubspot({fetch: fakeFetch, token: 'tok', offer: {client: 'Transportes Ejemplo', contactName: 'Ana Pérez Gil', contactEmail: 'Ana@Ejemplo.es', contactPhone: '600000000', q, lines: [['Cuota', '1,00 €']], validityDays: 30, today: new Date('2026-12-04T10:00:00Z')}});
 assert.ok(calls.every((c) => c[3] === 'Bearer tok'));
 assert.equal(result.companyId, '7', 'Existing company reused');
 const contact = calls.find((c) => c[0] === 'POST' && c[1] === '/crm/v3/objects/contacts');
 assert.deepEqual(contact[2].properties, {company: 'Transportes Ejemplo', email: 'ana@ejemplo.es', firstname: 'Ana', lastname: 'Pérez Gil', phone: '600000000'});
 const deal = calls.find((c) => c[1] === '/crm/v3/objects/deals')[2].properties;
 assert.equal(deal.dealname, 'TransGest Pro Intelligence · Transportes Ejemplo');
 assert.equal(deal.amount, (q.firstYear.net / 100).toFixed(2));
 assert.equal(deal.closedate, '2027-01-03T10:00:00.000Z');
 assert.ok(calls.some((c) => c[1].includes('/associations/default/companies/7')));
 assert.match(calls.find((c) => c[1] === '/crm/v3/objects/notes')[2].properties.hs_note_body, /Primer año/);
 assert.match(result.url, /^https:\/\/app-eu1\.hubspot\.com\/contacts\/555\/record\/0-3\//);
 await assert.rejects(sendOfferToHubspot({fetch: fakeFetch, token: '', offer: {}}), /no está configurado/);
});

test('HubSpot: lead de la web con contacto nuevo, empresa existente y nota con la página de origen', async () => {
 const {sendLeadToHubspot} = await import('../src/lib/hubspot.mjs');
 const calls = [];
 let id = 200;
 const fakeFetch = async (url, init) => {
  const path = url.replace('https://api.hubapi.com', '');
  const body = init.body ? JSON.parse(init.body) : undefined;
  calls.push([init.method, path, body]);
  let data = {id: String(++id)};
  if (path.endsWith('/search')) data = {results: path.includes('companies') ? [{id: '9'}] : []};
  return {ok: true, status: 200, json: async () => data};
 };
 const result = await sendLeadToHubspot({fetch: fakeFetch, token: 'tok', lead: {type: 'demo', name: 'Luis Gómez', company: 'Frutas <Sur>', email: 'Luis@Sur.es', phone: '', vehicles: '6-20', message: 'Hola', sourcePage: '/blog/deca/', today: new Date('2026-12-06T10:00:00Z')}});
 const contact = calls.find((c) => c[0] === 'POST' && c[1] === '/crm/v3/objects/contacts')[2].properties;
 assert.deepEqual(contact, {company: 'Frutas <Sur>', email: 'luis@sur.es', firstname: 'Luis', lastname: 'Gómez', lifecyclestage: 'lead', hs_lead_status: 'NEW'});
 assert.equal(result.companyId, '9');
 assert.ok(!calls.some((c) => c[1] === '/crm/v3/objects/companies'), 'Existing company reused');
 const note = calls.find((c) => c[1] === '/crm/v3/objects/notes')[2].properties.hs_note_body;
 assert.match(note, /Solicitud de demo/);
 assert.match(note, /\/blog\/deca\//);
 assert.match(note, /6-20/);
 assert.ok(calls.some((c) => c[1] === `/crm/v4/objects/notes/${result.noteId}/associations/default/contacts/${result.contactId}`));
 assert.ok(!calls.some((c) => c[1].includes('/deals')), 'No deal for web leads');
 // Contacto existente: se actualiza sin tocar la fase del ciclo de vida.
 const existing = async (url, init) => {
  const path = url.replace('https://api.hubapi.com', '');
  calls.push([init.method, path, init.body ? JSON.parse(init.body) : undefined]);
  return {ok: true, status: 200, json: async () => path.endsWith('/search') ? {results: [{id: '42'}]} : {id: '300'}};
 };
 calls.length = 0;
 await sendLeadToHubspot({fetch: existing, token: 'tok', lead: {type: 'contact', name: 'Luis', company: 'Sur', email: 'luis@sur.es', topic: 'Precios', message: 'x', sourcePage: '', today: new Date()}});
 const patch = calls.find((c) => c[0] === 'PATCH');
 assert.equal(patch[1], '/crm/v3/objects/contacts/42');
 assert.equal(Object.hasOwn(patch[2].properties, 'lifecyclestage'), false);
 assert.match(calls.find((c) => c[1] === '/crm/v3/objects/notes')[2].properties.hs_note_body, /desconocida/);
 await assert.rejects(sendLeadToHubspot({fetch: existing, token: '', lead: {}}), /no está configurado/);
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
 assert.deepEqual(importers.map((f) => f.split('/src/')[1]).sort(), ['pages/tarificador/hubspot.ts', 'pages/tarificador/index.astro']);
 assert.match(read('src/pages/tarificador/hubspot.ts'), /tarificadorAccess\(request, env\)/, 'HubSpot endpoint behind the same password');
 for (const file of ['src/lib/tarificador.mjs', 'src/lib/tarificador-client.mjs']) {
  const source = read(file);
  assert.doesNotMatch(source, /\b(16900|25900|34900|53900|47900|95900|150000)\b/, file + ' must not embed internal prices');
  assert.doesNotMatch(source, /localStorage|sessionStorage|XMLHttpRequest|sendBeacon/, file + ' must not store data');
  assert.deepEqual([...source.matchAll(/fetch\(([^,)]*)/g)].map((m) => m[1]), file.endsWith('client.mjs') ? ["'/tarificador/hubspot'"] : [], file + ' only sends the offer to HubSpot on request');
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
 // Fecha del pacto (09/12/2026): semanas de martes a lunes; misma semana = sin revisión.
 const {fuelWeek} = await import('../src/lib/transport-tools.mjs');
 assert.equal(fuelWeek('2026-12-07'), '2026-12-07');
 assert.equal(fuelWeek('2026-12-08'), '2026-12-14');
 assert.equal(fuelWeek('2026-02-30'), null);
 const sameWeek = fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.400', preTaxAtTransport: '0.900', contractDate: '2026-12-08', transportDate: '2026-12-13'});
 assert.equal(sameWeek.sameWeek, true); assert.equal(sameWeek.applies, false); assert.equal(sameWeek.delta, 0);
 const dated = fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.300', fuelAtTransport: '1.400', preTaxAtTransport: '0.900', contractDate: '2026-11-03', transportDate: '2026-12-02'});
 assert.equal(dated.contractWeek, '2026-11-09'); assert.equal(dated.transportWeek, '2026-12-07'); assert.ok(dated.applies);
 assert.equal(fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.3', fuelAtTransport: '1.4', preTaxAtTransport: '0.9', contractDate: '2026-12-02', transportDate: '2026-11-02'}).datesReversed, true);
 // Con devolución del gasóleo profesional: (1,300−0,049)/(1,200−0,049) − 1 = 8,69 % (sin ella, 8,33 %).
 const refund = fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.200', fuelAtTransport: '1.300', preTaxAtTransport: '0.750', professionalRefund: true});
 assert.equal(refund.G.toFixed(2), '8.69');
 assert.equal(fuelRevision({vehicle: 'a', price: '1000', fuelAtContract: '1.200', fuelAtTransport: '1.300', preTaxAtTransport: '0.750'}).G.toFixed(2), '8.33');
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
 assert.equal(FREE_TOOLS.length, 8); // 09/12: + planificador de rutas y parkings para camiones; 19/12: + generar DeCA gratis (Hafssa)
});
