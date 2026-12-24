// Source-level regression checks. These do not prove rankings, indexing or email delivery.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const articles = {
  'que-es-deca-transporte': {
    title: 'Qué es el DeCA en transporte y qué exige desde octubre de 2026',
    description: 'Qué es el DeCA en transporte, a quién afecta desde el 5 de octubre de 2026 y qué revisar en datos, PDF, QR, acceso del conductor y conservación.',
    category: 'normativa',
    updatedDate: '2026-10-18',
    requiredLinks: ['/deca-2026/', '/software-deca/', '/blog/deca-ecmr-diferencias/', '/blog/que-es-un-tms-transporte/'],
  },
  'que-es-un-tms-transporte': {
    title: 'Qué es un TMS de transporte y para qué sirve',
    description: 'Qué es un TMS o sistema de gestión del transporte, qué funciones debe tener y cuándo compensa un software TMS en una empresa de transporte pequeña o mediana.',
    category: 'gestion',
    // 03/12/2026: enlaces a precios, páginas de funciones y calculadora.
    // 20/12/2026 (autorizado por la dueña): descripción para «sistema TMS» y enlace a la página de pymes.
    updatedDate: '2026-12-20',
    requiredLinks: ['/deca-2026/', '/transgest/', '/transgest/precios/', '/solicitar-demo/', '/blog/cuanto-cuesta-software-transporte/', '/app-conductores-transporte/', '/herramientas/coste-por-kilometro-camion/', '/programa-gestion-transporte-pymes/'],
  },
};
const layout = read('src/pages/blog/[...slug].astro');
const ctaExpression = layout.match(/const nextStep = ([\s\S]*?);\n/)?.[1];
assert.ok(ctaExpression, 'The targeted CTA configuration must exist');
const nextStepFor = (slug) => vm.runInNewContext(ctaExpression, { post: { slug } }, { timeout: 1000 });

function routeExists(href) {
  const { pathname } = new URL(href, 'https://gauna.es');
  assert.ok(pathname.startsWith('/') && !pathname.includes('..'));
  const route = decodeURIComponent(pathname).replace(/^\/+|\/+$/g, '');
  const candidates = [
    `src/pages/${route}.astro`, `src/pages/${route}/index.astro`, `public/${route}`,
  ];
  if (route.startsWith('blog/')) candidates.push(`src/content/${route}.md`, `src/content/${route}.mdx`);
  return candidates.some((path) => existsSync(resolve(root, path)));
}

for (const [slug, expected] of Object.entries(articles)) {
  const source = read(`src/content/blog/${slug}.md`);
  test(`${slug}: original identity is preserved and update date is explicit`, () => {
    const frontmatter = source.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
    assert.ok(frontmatter);
    const fields = Object.fromEntries(frontmatter.split('\n').map((line) => {
      const split = line.indexOf(':');
      return [line.slice(0, split), line.slice(split + 1).trim()];
    }));
    assert.equal(JSON.parse(fields.title), expected.title);
    assert.equal(JSON.parse(fields.description), expected.description);
    assert.equal(JSON.parse(fields.category), expected.category);
    assert.equal(fields.pubDate, '2026-09-14');
    assert.equal(fields.updatedDate, expected.updatedDate);
    assert.equal(fields.slug, undefined);
    assert.equal(fields.draft, undefined);
    assert.doesNotMatch(source, /^# /m, 'H1 is rendered by the layout, not duplicated in Markdown');
  });
  test(`${slug}: contextual links resolve to repository routes`, () => {
    const links = [...source.matchAll(/\[([^\]]+)\]\((\/[^)]+)\)/g)];
    for (const href of expected.requiredLinks) assert.ok(links.some((match) => match[2] === href), `Missing ${href}`);
    for (const [, label, href] of links) {
      assert.ok(label.trim().length > 4, `Empty or unhelpful anchor: ${href}`);
      assert.ok(routeExists(href), `No route found for ${href}`);
    }
  });
  test(`${slug}: conversion uses existing product and demo URLs, not an unpublished download`, () => {
    const cta = nextStepFor(slug);
    assert.ok(cta && cta.title && cta.description && cta.productLabel && cta.resourceLabel);
    assert.ok(routeExists(cta.productHref));
    assert.ok(routeExists(cta.resourceHref));
    assert.ok(routeExists('/solicitar-demo/'));
    assert.doesNotMatch(JSON.stringify(cta), /descargar|te hemos enviado|\.pdf/i);
    assert.match(layout, /nextStep \? \(/);
    assert.match(layout, /<a href=\{nextStep\.productHref\}/);
    assert.match(layout, /<a href="\/solicitar-demo\/"/);
  });
}

test('the product and demo footer is limited to the selected articles', () => {
  const selected = new Set([...Object.keys(articles), 'digitalizacion-albaranes-transporte', 'deca-ecmr-diferencias', 'e-cmr-carta-de-porte-electronica', 'ia-transporte-como-prepararse', 'procesos-manuales-empresa-transporte', 'tms-frente-a-excel-transporte', 'cuanto-cuesta-software-transporte']);
  for (const filename of readdirSync(resolve(root, 'src/content/blog'))) {
    if (!filename.endsWith('.md')) continue;
    const slug = filename.slice(0, -3);
    const cta = nextStepFor(slug);
    if (selected.has(slug)) {
      assert.ok(cta && routeExists(cta.productHref) && routeExists(cta.resourceHref), slug);
    } else {
      assert.equal(cta, null, slug);
    }
  }
  assert.equal(nextStepFor('future-unrelated-article'), null);
});

test('DeCA retains its legal source and existing section headings', () => {
  const source = read('src/content/blog/que-es-deca-transporte.md');
  assert.ok(source.includes('https://www.boe.es/buscar/act.php?id=BOE-A-2026-12784'));
  for (const heading of ['¿Qué significa DeCA?', '¿Desde cuándo es obligatorio el DeCA digital?', '¿A quién afecta?', 'Un DeCA no es simplemente un PDF guardado en una carpeta', '¿Cómo se presenta el DeCA en carretera?', '¿Cuánto tiempo debe conservarse?', '¿Qué debe revisar una empresa desde octubre de 2026?', 'Fuentes oficiales']) {
    assert.ok(source.includes(`## ${heading}\n`), `Missing original heading: ${heading}`);
  }
  assert.ok(source.includes('no sustituye el análisis jurídico de un caso concreto'));
});

test('TMS adds one practical selection section without removing existing topics', () => {
  const source = read('src/content/blog/que-es-un-tms-transporte.md');
  const heading = '## Qué debe tener un TMS para una empresa de transporte';
  assert.equal(source.split(heading).length - 1, 1);
  for (const section of ['Qué significa TMS', 'Qué debería gestionar un TMS de transporte', 'TMS frente a Excel', 'Cuándo compensa implantar un programa de gestión de transporte', 'Qué debería buscar una empresa al elegir un TMS', 'TMS para empresas pequeñas y medianas', 'TransGest como TMS de transporte']) {
    assert.ok(source.includes(`## ${section}\n`));
  }
  assert.ok(source.includes('Una prueba útil consiste en llevar a la demo un servicio representativo'));
});

test('TMS explains free options without presenting TransGest as a free product', () => {
  const source = read('src/content/blog/que-es-un-tms-transporte.md');
  const heading = '## Software de transporte gratuito: qué revisar antes de elegir';
  assert.equal(source.split(heading).length - 1, 1, 'One explanatory section, not repeated keyword blocks');
  const section = source.split(heading)[1].split('\n## ')[0];
  assert.ok(section.includes('Una opción sin cuota puede encajar'));
  for (const term of ['prueba temporal', 'Alcance y límites', 'Acceso a tus datos', 'Puesta en marcha y soporte', 'Continuidad']) {
    assert.ok(section.includes(term), `Missing buyer consideration: ${term}`);
  }
  assert.ok(section.includes('**TransGest es una solución comercial:**'));
  assert.ok(section.includes('no equivale a una licencia gratuita'));
  assert.doesNotMatch(section, /\d[\d.,]*\s*(?:€|EUR\b|euros\b)|ahorro garantizado|todo incluido|gratis para siempre/i);
});

test('TMS links once to the existing cost guide and preserves the demo path', () => {
  const source = read('src/content/blog/que-es-un-tms-transporte.md');
  const links = [...source.matchAll(/\[([^\]]+)\]\(\/blog\/cuanto-cuesta-software-transporte\/\)/g)];
  assert.equal(links.length, 1);
  assert.equal(links[0][1], 'cuánto cuesta un software de transporte');
  assert.ok(routeExists('/blog/cuanto-cuesta-software-transporte/'));
  assert.doesNotMatch(read('src/content/blog/cuanto-cuesta-software-transporte.md'), /^draft:\s*true\s*$/m);
  assert.ok(source.includes('[solicitar una demo](/solicitar-demo/)'));
});

test('canonical, H1 and Article schema remain linked to the existing article metadata', () => {
  assert.ok(layout.includes('const canonical = `/blog/${post.slug}/`;'));
  assert.ok(layout.includes("'@type': 'Article'"));
  assert.ok(layout.includes('datePublished: published'));
  assert.ok(layout.includes('dateModified: modified'));
  assert.ok(layout.includes('(post.data.updatedDate ?? post.data.pubDate).toISOString()'));
  assert.equal((layout.match(/<h1\b/g) || []).length, 1);
  assert.match(layout, /<h1[^>]*>\s*\{post\.data\.title\}\s*<\/h1>/);
});

test('albaranes FAQ is defined once in frontmatter and rendered with FAQPage markup', () => {
  const source = read('src/content/blog/digitalizacion-albaranes-transporte.md');
  const frontmatter = source.match(/^---\n([\s\S]*?)\n---\n/)?.[1];
  for (const q of ['¿Qué es un albarán digital?', '¿Es válido un albarán digital en transporte?', '¿Qué programa sirve para gestionar albaranes digitales?']) {
    assert.ok(frontmatter.includes(`q: "${q}"`), q);
  }
  for (const href of ['/blog/e-cmr-carta-de-porte-electronica/', '/deca-2026/', '/transgest/']) {
    assert.ok(frontmatter.includes(`](${href})`), href);
    assert.ok(routeExists(href), href);
  }
  assert.ok(layout.includes("'@type': 'FAQPage'"));
  assert.ok(layout.includes('acceptedAnswer: { \'@type\': \'Answer\', text: faqText(faq.a) }'));
  assert.ok(layout.includes('escapeHtml(answer).replace(faqLink'), 'Answers are escaped before links are added');
});

test('e-CMR and DeCA/eCMR articles target different searches', () => {
  const ecmr = read('src/content/blog/e-cmr-carta-de-porte-electronica.md');
  const deca = read('src/content/blog/deca-ecmr-diferencias.md');
  assert.match(ecmr, /^seoTitle: "e-CMR o CMR electrónico: la carta de porte electrónica en España \(2026\)"$/m);
  assert.match(deca, /^seoTitle: "DeCA y eCMR: diferencias y cuándo se pueden usar juntos"$/m);
  const firstParagraph = deca.split(/\n---\n/)[1].trim().split('\n\n')[0];
  assert.ok(firstParagraph.includes('[qué es el e-CMR](/blog/e-cmr-carta-de-porte-electronica/)'));
  assert.equal(deca.split('](/blog/e-cmr-carta-de-porte-electronica/)').length - 1, 1);
});

test('AI article links into the product, the demo and the related guides', () => {
  const source = read('src/content/blog/ia-transporte-como-prepararse.md');
  for (const href of ['/transgest/', '/transgest/precios/', '/solicitar-demo/', '/blog/que-es-un-tms-transporte/', '/blog/digitalizacion-albaranes-transporte/', '/software-deca/', '/deca-2026/', '/blog/e-cmr-carta-de-porte-electronica/']) {
    assert.ok(source.includes(`](${href})`), href);
    assert.ok(routeExists(href), href);
  }
  assert.match(source, /^category: "tecnologia"$/m);
  assert.ok(source.includes('](/blog/procesos-manuales-empresa-transporte/)'));
});

test('manual processes article links into the product, the demo and the related guides', () => {
  const source = read('src/content/blog/procesos-manuales-empresa-transporte.md');
  for (const href of ['/blog/ia-transporte-como-prepararse/', '/transgest/', '/transgest/precios/', '/solicitar-demo/', '/blog/digitalizacion-albaranes-transporte/', '/blog/que-es-un-tms-transporte/', '/software-deca/']) {
    assert.ok(source.includes(`](${href})`), href);
    assert.ok(routeExists(href), href);
  }
  assert.match(source, /^category: "gestion"$/m);
  assert.ok(source.includes('¿Quieres verlo con un viaje de tu empresa? [Pide una demo](/solicitar-demo/)'));
  assert.ok(source.includes('## Cómo encaja TransGest'));
});

test('DeCA 2026 page targets «nuevo deca 2026» and links to the DeCA software page', () => {
  const page = read('src/pages/deca-2026/index.astro');
  assert.match(page, /const pageTitle = 'Nuevo DeCA 2026: qué cambia el 5 de octubre y cómo prepararte \| TransGest';/);
  assert.match(page, /Nuevo DeCA 2026:\s*<span class="text-teal-700">lo que cambia para el transporte<\/span>/);
  const summary = page.slice(page.indexOf('id="resumen"'), page.indexOf('¿A quién afecta?'));
  assert.match(summary, /<a href="\/software-deca\/"[^>]*>software DeCA<\/a>/);
  assert.ok(read('src/content/blog/que-es-deca-transporte.md').includes('[nuevo DeCA 2026](/deca-2026/)'));
});
