import { getCollection } from 'astro:content';

// Artículos publicados del blog. El `slug` (la dirección del artículo) es el nombre del archivo.
export async function getPublishedPosts() {
  const entries = await getCollection('blog', ({ data }) => !data.draft);
  // Orden fijo por nombre: es el que decide entre artículos con la misma fecha.
  entries.sort((a, b) => (a.id < b.id ? -1 : 1));
  return entries.map((entry) => ({ ...entry, slug: entry.id }));
}
