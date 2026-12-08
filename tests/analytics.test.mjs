import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeSend, cleanUrl, connectIntentBridge, watchConversions } from '../src/lib/analytics.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('analytics URLs keep only the path and utm_* parameters', () => {
  assert.equal(cleanUrl('https://gauna.es/solicitar-demo/?email=private@example.com&utm_source=google&utm_campaign=deca#x'), 'https://gauna.es/solicitar-demo/?utm_source=google&utm_campaign=deca');
  assert.equal(cleanUrl('https://gauna.es/contacto/?phone=600000000'), 'https://gauna.es/contacto/');
  assert.deepEqual(beforeSend({ type: 'pageview', url: 'https://gauna.es/?q=x' }), { type: 'pageview', url: 'https://gauna.es/' });
});

function fakeWindow(pathname = '/deca-2026/') {
  const handlers = new Map(); const dispatched = [];
  return {
    handlers, dispatched,
    location: { pathname },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init.detail; } },
    addEventListener: (type, handler) => handlers.set(type, handler),
    removeEventListener: (type) => handlers.delete(type),
    dispatchEvent: (event) => dispatched.push(event),
    MutationObserver: class { constructor(cb) { this.cb = cb; fakeWindow.observers.push(this); } observe() {} disconnect() { this.off = true; } },
  };
}
fakeWindow.observers = [];

test('CTA intents become cta_click events without URLs or personal data', () => {
  const win = fakeWindow(); const sent = [];
  const cleanup = connectIntentBridge(win, (name, props) => sent.push([name, props]));
  assert.deepEqual(win.dispatched[0].detail, { analytics: true });
  win.handlers.get('gauna:navigation-intent')({ detail: { event: 'navigation_intent', action: 'demo', page_group: 'deca', placement: 'content' } });
  win.handlers.get('gauna:navigation-intent')({ detail: { event: 'navigation_intent', action: 'plans', page_group: 'home', placement: 'header', plan: 'Pro' } });
  assert.deepEqual(sent, [['cta_click', { action: 'demo', where: 'deca-content' }], ['cta_click', { action: 'plans:Pro', where: 'home-header' }]]);
  cleanup(); assert.equal(win.handlers.size, 0);
});

test('a form conversion is sent once, only when the success box becomes visible', () => {
  fakeWindow.observers = [];
  const win = fakeWindow('/solicitar-demo/'); const sent = [];
  const success = { hidden: false, classList: { contains: (c) => c === 'hidden' && success.isHidden }, isHidden: true };
  const doc = { querySelector: (sel) => sel === '#demo-form-success' ? success : sel === '#demo-form input[name="sourcePage"]' ? { value: '/blog/que-es-deca-transporte/' } : null };
  watchConversions(win, doc, (name, props) => sent.push([name, props]));
  assert.equal(fakeWindow.observers.length, 1);
  fakeWindow.observers[0].cb(); assert.equal(sent.length, 0);
  success.isHidden = false; fakeWindow.observers[0].cb(); fakeWindow.observers[0].cb();
  assert.deepEqual(sent, [['demo_request', { form: 'demo_page', page_group: 'deca' }]]);
});

test('every event has at most 2 properties (Vercel Pro limit)', () => {
  const win = fakeWindow(); const sent = [];
  connectIntentBridge(win, (name, props) => sent.push(props));
  win.handlers.get('gauna:navigation-intent')({ detail: { action: 'plans', page_group: 'plans', placement: 'content', plan: 'Pro Intelligence' } });
  assert.ok(sent.every((props) => Object.keys(props).length <= 2));
});

test('analytics is cookieless and installed from the shared layout', () => {
  const source = read('src/lib/analytics.mjs');
  assert.doesNotMatch(source, /localStorage|sessionStorage|document\.cookie|new FormData|gtag\s*\(|dataLayer/);
  const layout = read('src/layouts/BaseLayout.astro');
  assert.match(layout, /inject\(\{ beforeSend \}\)/);
  assert.match(layout, /connectIntentBridge\(window, track\)/);
  assert.match(layout, /watchConversions\(window, document, track\)/);
  assert.match(read('astro.config.mjs'), /webAnalytics: \{ enabled: false \}/, 'the adapter must not inject a second script');
});

test('visitors can switch off measurement, and Global Privacy Control is respected', async () => {
  const { measurementAllowed, setMeasurement, OPT_OUT_KEY } = await import('../src/lib/measurement-preference.mjs');
  const store = new Map();
  const win = { navigator: {}, localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } };
  assert.equal(measurementAllowed(win), true);
  assert.equal(setMeasurement(win, false), true);
  assert.equal(store.get(OPT_OUT_KEY), 'no');
  assert.equal(measurementAllowed(win), false);
  setMeasurement(win, true);
  assert.equal(measurementAllowed(win), true);
  assert.equal(measurementAllowed({ ...win, navigator: { globalPrivacyControl: true } }), false);
  assert.equal(measurementAllowed({ navigator: {}, get localStorage() { throw new Error('blocked'); } }), true);
});

test('analytics only loads when allowed and legal pages describe it', () => {
  const layout = read('src/layouts/BaseLayout.astro');
  assert.match(layout, /if \(measurementAllowed\(window\)\) \{\s*inject\(/);
  assert.doesNotMatch(layout, /fonts\.googleapis\.com/);
  const cookies = read('src/pages/politica-cookies.astro');
  for (const name of ['Vercel Web Analytics', 'Cloudflare Turnstile', 'tg_checkout', 'gauna_medicion', 'id="preferencias"']) assert.ok(cookies.includes(name), name);
  const privacy = read('src/pages/politica-privacidad.astro');
  assert.doesNotMatch(privacy, /no activa una herramienta adicional de analítica/);
  assert.match(privacy, /politica-cookies\/#preferencias/);
  assert.match(read('src/components/Footer.astro'), /Configurar cookies/);
});
