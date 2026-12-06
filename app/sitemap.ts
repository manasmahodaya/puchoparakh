import type { MetadataRoute } from 'next';
import { SITE_URL, categories, guides } from '../lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['', '/guides', '/about', ...categories.map(c => `/category/${c.slug}`), ...guides.map(g => `/guides/${g.slug}`)];
  return paths.map(p => ({ url: `${SITE_URL}${p}`, changeFrequency: 'weekly', priority: p === '' ? 1 : 0.7 }));
}
