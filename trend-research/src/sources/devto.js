// dev.to public API. It has no free-text search, only tag browsing, so it matches
// when the niche is exactly a dev.to tag (for example "ai" or "webdev").
import { getJson } from '../http.js';
import { slugify } from '../util.js';

export function parse(json) {
  return (Array.isArray(json) ? json : []).map((a) => ({
    platform: 'devto',
    kind: 'article',
    id: `devto-${a.id}`,
    title: a.title || '',
    text: a.description || '',
    url: a.url,
    sourceUrl: a.url,
    author: a.user?.username || '',
    publishedAt: Date.parse(a.published_at),
    metrics: { views: null, likes: a.positive_reactions_count ?? null, comments: a.comments_count ?? null, shares: null },
  }));
}

export const devto = {
  id: 'devto',
  label: 'dev.to',
  description: 'Top articles for a dev.to tag that matches the niche. Tag-only matching.',
  keys: { required: [], optional: [], howTo: 'No key needed. Matches only existing dev.to tags.' },
  supportsPriorWindow: false,
  metricNotes: { views: 'Not in public list responses', likes: 'Positive reactions', comments: 'Comment count', shares: 'Not exposed' },
  async fetchWindow({ query, days, limit }) {
    const tag = slugify(query);
    const url = `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&top=${days}&per_page=${Math.min(limit, 100)}`;
    const items = parse(await getJson(url));
    return {
      items,
      total: null,
      note: items.length ? null : `No dev.to articles for the tag "${tag}". dev.to matches exact tags only.`,
    };
  },
};
