// Hacker News via the Algolia search API (public, no key). Stories are dated by created_at_i.
import { getJson } from '../http.js';

export function parse(json) {
  return (json.hits || [])
    .filter((h) => h.title)
    .map((h) => {
      const discussion = `https://news.ycombinator.com/item?id=${h.objectID}`;
      return {
        platform: 'hackernews',
        kind: 'story',
        id: `hn-${h.objectID}`,
        title: h.title,
        text: '',
        url: h.url || discussion,
        sourceUrl: discussion,
        author: h.author || '',
        publishedAt: h.created_at_i ? h.created_at_i * 1000 : Date.parse(h.created_at),
        metrics: { views: null, likes: h.points ?? null, comments: h.num_comments ?? null, shares: null },
      };
    });
}

export const hackernews = {
  id: 'hackernews',
  label: 'Hacker News',
  description: 'Stories matching the niche, with points (likes) and comment counts.',
  keys: { required: [], optional: [], howTo: 'No key needed.' },
  supportsPriorWindow: true,
  metricNotes: { views: 'Not exposed', likes: 'Points', comments: 'Comments', shares: 'Not exposed' },
  async fetchWindow({ query, from, to, limit }) {
    const url = 'https://hn.algolia.com/api/v1/search?' + new URLSearchParams({
      query,
      tags: 'story',
      numericFilters: `created_at_i>${Math.floor(from / 1000)},created_at_i<${Math.floor(to / 1000)}`,
      hitsPerPage: String(Math.min(limit, 100)),
    });
    const json = await getJson(url);
    return { items: parse(json), total: json.nbHits ?? null };
  },
};
