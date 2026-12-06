// 06/12/2026 (auditoría SEO/GEO): feed RSS del blog para lectores y buscadores con IA.
import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';

export const prerender = true;

export async function GET(context) {
  const posts = (await getCollection('blog', ({ data }) => !data.draft))
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
  return rss({
    title: 'Blog de Gauna | Software y gestión del transporte',
    description: 'Guías sobre normativa, gestión y tecnología para empresas de transporte por carretera: DeCA, eCMR, VeriFactu, costes y digitalización.',
    site: context.site,
    customData: '<language>es-es</language>',
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.updatedDate ?? post.data.pubDate,
      link: `/blog/${post.slug}/`,
      categories: post.data.tags,
    })),
  });
}
