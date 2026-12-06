// Prueba social: solo datos reales; los bloques vacíos no se pintan y sameAs solo admite https.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SOCIAL_PROFILES, TESTIMONIALS, CLIENT_LOGOS, CASE_STUDIES,
  sameAsUrls, activeProfiles, publishedTestimonials, publishedLogos, publishedCases,
} from '../src/config/social-proof.mjs';

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('sameAs keeps only https profile URLs, trimmed and without duplicates', () => {
  const urls = sameAsUrls([
    { key: 'linkedin', label: 'LinkedIn', url: ' https://www.linkedin.com/company/gauna/ ' },
    { key: 'dup', label: 'Dup', url: 'https://www.linkedin.com/company/gauna/' },
    { key: 'google', label: 'Google', url: '' },
    { key: 'bad', label: 'Bad', url: 'http://example.com/' },
    { key: 'js', label: 'JS', url: 'javascript:alert(1)' },
  ]);
  assert.deepEqual(urls, ['https://www.linkedin.com/company/gauna/']);
});

test('current profiles are empty or valid https URLs', () => {
  for (const profile of SOCIAL_PROFILES) {
    assert.ok(profile.url === '' || activeProfiles([profile]).length === 1, profile.key);
  }
});

test('incomplete entries are not published', () => {
  assert.equal(publishedTestimonials([{ quote: 'Bien', name: '', company: 'X' }]).length, 0);
  assert.equal(publishedLogos([{ name: 'X', logo: '' }]).length, 0);
  assert.equal(publishedCases([{ company: 'X', before: 'a', after: '' }]).length, 0);
  assert.equal(publishedTestimonials([{ quote: 'Bien', name: 'Ana', role: 'Gerente', company: 'X' }]).length, 1);
});

test('no placeholder or invented content in the published lists', () => {
  const text = JSON.stringify([TESTIMONIALS, CLIENT_LOGOS, CASE_STUDIES]).toLowerCase();
  for (const word of ['lorem', 'ejemplo', 'placeholder', 'acme', 'xxx', 'transportes ejemplo']) {
    assert.ok(!text.includes(word), `placeholder text found: ${word}`);
  }
  for (const item of CLIENT_LOGOS) assert.match(item.logo, /^\/clientes\//);
});

test('layout, footer, about and demo pages read from the social proof config', () => {
  assert.match(read('src/layouts/BaseLayout.astro'), /sameAs: sameAsUrls\(\)/);
  assert.match(read('src/pages/sobre-nosotros.astro'), /<SocialProof \/>/);
  assert.match(read('src/pages/solicitar-demo.astro'), /<SocialProof \/>/);
  // Home, /transgest/ y precios congelados hasta el 20/12/2026 (rediseño de la PR #37).
  assert.doesNotMatch(read('src/pages/index.astro'), /SocialProof/);
  assert.match(read('src/components/Footer.astro'), /activeProfiles\(\)/);
});
