// Prueba social de gauna.es: perfiles oficiales, testimonios, logos de clientes y casos de éxito.
//
// Regla: aquí solo entran datos REALES y con permiso por escrito del cliente. Nada inventado ni de ejemplo:
// Google penaliza las reseñas falsas y la Ley de Competencia Desleal (art. 5 y 27) también.
// Mientras una lista esté vacía, su bloque no se pinta en la web; con que haya un elemento, aparece solo.
//
// Cómo rellenarlo:
// - SOCIAL_PROFILES: URL https completas de los perfiles oficiales de la empresa (no personales).
//   Se usan en el schema Organization (`sameAs`) y en el pie de página.
// - TESTIMONIALS: cita literal (2–3 frases), nombre y cargo de quien la firma, empresa y, si se sabe, flota.
//   `logo` es opcional: ruta a un SVG/PNG en /public/clientes/.
// - CLIENT_LOGOS: nombre de la empresa y ruta al logo en /public/clientes/ (SVG o PNG con fondo transparente).
// - CASE_STUDIES: el antes y el después de un cliente, con una cifra medible si la hay.

/** @type {{ key: string, label: string, url: string }[]} */
export const SOCIAL_PROFILES = [
  { key: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/gauna-software-32a386441/' },
  { key: 'google', label: 'Google', url: '' }, // Ficha de Perfil de Empresa en Google (enlace de Maps o g.page)
  { key: 'youtube', label: 'YouTube', url: '' },
  { key: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/gaunasoftwarestudio/' },
  { key: 'facebook', label: 'Facebook', url: '' },
  { key: 'x', label: 'X', url: '' },
];

/** @type {{ quote: string, name: string, role: string, company: string, fleet?: string, logo?: string }[]} */
export const TESTIMONIALS = [];

/** @type {{ name: string, logo: string, url?: string }[]} */
export const CLIENT_LOGOS = [];

/** @type {{ company: string, sector: string, fleet?: string, before: string, after: string, metric?: { value: string, label: string }, quote?: string, href?: string }[]} */
export const CASE_STUDIES = [];

const HTTPS_URL = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i;

export const isPublicUrl = (url) => typeof url === 'string' && HTTPS_URL.test(url.trim());

/** Perfiles con URL válida, en el orden de la lista. */
export function activeProfiles(profiles = SOCIAL_PROFILES) {
  return profiles.filter((profile) => isPublicUrl(profile.url)).map((profile) => ({ ...profile, url: profile.url.trim() }));
}

/** URL para `sameAs` del schema Organization (sin duplicados). */
export function sameAsUrls(profiles = SOCIAL_PROFILES) {
  return [...new Set(activeProfiles(profiles).map((profile) => profile.url))];
}

const filled = (value) => typeof value === 'string' && value.trim().length > 0;

export const publishedTestimonials = (items = TESTIMONIALS) =>
  items.filter((item) => filled(item.quote) && filled(item.name) && filled(item.company));

export const publishedLogos = (items = CLIENT_LOGOS) => items.filter((item) => filled(item.name) && filled(item.logo));

export const publishedCases = (items = CASE_STUDIES) =>
  items.filter((item) => filled(item.company) && filled(item.before) && filled(item.after));

export const hasSocialProof = () =>
  publishedTestimonials().length > 0 || publishedLogos().length > 0 || publishedCases().length > 0;
