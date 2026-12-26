import { PROVINCES } from './src/lib/truck-route.mjs';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import vercel from '@astrojs/vercel';
import { readdirSync, readFileSync } from 'node:fs';
import { loadLocalEnv, privateEnvPlugin } from './src/lib/server-env.mjs';
loadLocalEnv();
const PARKING_PROVINCE_SLUGS = PROVINCES.map((p) => p.slug);

const SITE = 'https://gauna.es';

// Astro must reconstruct the public URL behind Vercel's proxy so same-origin
// checks compare the browser origin with gauna.es rather than an internal host.
const allowedDomains = [
  {hostname:'gauna.es',protocol:'https'},
  {hostname:'www.gauna.es',protocol:'https'},
];
for (const host of new Set([process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL])) {
  if (typeof host === 'string' && /^[a-zA-Z0-9-]+\.vercel\.app$/.test(host)) {
    allowedDomains.push({hostname:host,protocol:'https'});
  }
}
if (process.env.NODE_ENV !== 'production') {
  allowedDomains.push({hostname:'localhost',protocol:'http'}, {hostname:'127.0.0.1',protocol:'http'});
}

const normalizePage = (page) => {
  return page.endsWith('/') ? page : `${page}/`;
};

// Dates reflect the editorial changes, never the time of the build.
const seoUpdatedPages = new Map([
  ['/blog/que-es-deca-transporte/', '2026-10-18'],
  ['/blog/deca-para-transportistas-y-flotas/', '2026-10-18'],
  ['/blog/deca-ecmr-diferencias/', '2026-11-19'],
  ['/blog/requisitos-tecnicos-deca-pdf-qr-url/', '2026-10-25'],
  ['/blog/que-es-un-tms-transporte/', '2026-12-03'],
  ['/blog/digitalizacion-albaranes-transporte/', '2026-11-19'],
  ['/blog/e-cmr-carta-de-porte-electronica/', '2026-11-19'],
  ['/blog/', '2026-10-25'],
  ['/software-deca/', '2026-11-19'],
  ['/deca-2026/', '2026-10-18'],
  ['/transgest/', '2026-12-26'],
  ['/', '2026-12-26'],
  ['/transgest/precios/', '2026-12-03'],
  ['/programa-gestion-transporte-pymes/', '2026-12-06'],
  ['/tms-con-ia/', '2026-12-26'],
  ['/software-gestion-flotas/', '2026-12-06'],
  ['/planner/', '2026-12-23'],
  ['/planner/almacen-materiales-construccion/', '2026-12-23'],
  ['/software-transporte-grupaje/', '2026-12-06'],
  ['/software-transporte-frigorifico/', '2026-12-06'],
]);

// 06/12/2026 (auditoría SEO): los artículos sin fecha en la lista toman su fecha editorial
// del propio artículo (updatedDate o, si no hay, pubDate). Nunca la fecha de la build.
for (const file of readdirSync(new URL('./src/content/blog/', import.meta.url))) {
  if (!/\.mdx?$/.test(file)) continue;
  const path = `/blog/${file.replace(/\.mdx?$/, '')}/`;
  if (seoUpdatedPages.has(path)) continue;
  const text = readFileSync(new URL(`./src/content/blog/${file}`, import.meta.url), 'utf8');
  if (/^draft:\s*true\s*$/m.test(text)) continue;
  const date = text.match(/^updatedDate:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1] ?? text.match(/^pubDate:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1];
  if (date) seoUpdatedPages.set(path, date);
}

const excludedFromSitemap = new Set([
  `${SITE}/beta-tester/`,
  `${SITE}/transgest/demo/`,
  `${SITE}/dcd-2026/`,
]);

export default defineConfig({
  site: SITE,
  // Astro 7 quita por defecto los espacios entre enlaces y botones contiguos y juntaba palabras («Desde99 €»).
  compressHTML: true,
  security: {allowedDomains},
  vite: { plugins: [privateEnvPlugin()] },

  integrations: [
    sitemap({
      filter: (page) => {
        // Checkout and its result are noindex; assets are not HTML landing pages.
        // El tarificador es privado (usuario y clave): nunca en el sitemap.
        const pathname = new URL(page).pathname;
        return !pathname.startsWith('/tarificador/') && !pathname.startsWith('/guias/') && !pathname.startsWith('/og/') && !pathname.startsWith('/transgest/contratar/') && !excludedFromSitemap.has(normalizePage(page));
      },

      customPages: [
        // Parkings para camiones: páginas generadas en el servidor (no salen solas en el sitemap).
        `${SITE}/parking-camiones/`,
        ...PARKING_PROVINCE_SLUGS.map((slug) => `${SITE}/parking-camiones/${slug}/`),
        `${SITE}/solicitar-demo/`,
        `${SITE}/contacto/`,
        `${SITE}/software-deca/`,
        `${SITE}/deca-2026/`,
      ],

      serialize: (item) => {
        const url = normalizePage(item.url);
        const lastmod = seoUpdatedPages.get(new URL(url).pathname);
        if (lastmod) item.lastmod = lastmod;

        if (url === `${SITE}/`) {
          item.changefreq = 'weekly';
          item.priority = 1.0;
        }

        if (url === `${SITE}/transgest/`) {
          item.changefreq = 'weekly';
          item.priority = 0.95;
        }

        if (url === `${SITE}/transgest/precios/`) {
          item.changefreq = 'monthly';
          item.priority = 0.85;
        }

        if (url === `${SITE}/deca-2026/`) {
          item.changefreq = 'weekly';
          item.priority = 0.9;
        }

        if (url === `${SITE}/software-deca/`) {
          item.changefreq = 'weekly';
          item.priority = 0.9;
        }

        if (url === `${SITE}/solicitar-demo/`) {
          item.changefreq = 'monthly';
          item.priority = 0.85;
        }

        if (url === `${SITE}/sobre-nosotros/`) {
          item.changefreq = 'monthly';
          item.priority = 0.7;
        }

        if (url === `${SITE}/contacto/`) {
          item.changefreq = 'monthly';
          item.priority = 0.65;
        }

        return item;
      },
    }),

    mdx(),
  ],

  redirects: {
    '/beta-tester': {
      status: 301,
      destination: '/solicitar-demo/',
    },
    '/transgest/demo': {
      status: 301,
      destination: '/solicitar-demo/',
    },
    '/blog/primer-articulo': {
      status: 301,
      destination: '/deca-2026/',
    },
  },

  output: 'server',

  adapter: vercel({
    // La analítica se carga desde BaseLayout con @vercel/analytics (sin cookies, con eventos).
    // No activar aquí: se contarían las visitas dos veces.
    webAnalytics: { enabled: false },
    includeFiles: ['assets/guides/deca-2026-v2.1-original.pdf'],
    // Las paradas de OpenStreetMap se piden a Overpass una vez por semana y la consulta puede tardar.
    maxDuration: 60,
  }),
});
