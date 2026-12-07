// Lobsters (tech link aggregator) public JSON search. It returns the newest matches only,
// so older items inside a long window can be missing.
import { getJson } from '../http.js';

export function parse(json) {
  return (Array.isArray(json) ? json : []).map((s) => ({
    platform: 'lobsters',
    kind: 'story',
    id: `lobsters-${s.short_id}`,
    title: s.title || '',
    text: '',
    url: s.url || s.comments_url,
    sourceUrl: s.comments_url,
    author: typeof s.submitter_user === 'string' ? s.submitter_user : s.submitter_user?.username || '',
    publishedAt: Date.parse(s.created_at),
    metrics: { views: null, likes: s.score ?? null, comments: s.comment_count ?? null, shares: null },
  }));
}

export const lobsters = {
  id: 'lobsters',
  label: 'Lobsters',
  description: 'Newest matching stories on Lobsters. Tech-focused.',
  keys: { required: [], optional: [], howTo: 'No key needed.' },
  supportsPriorWindow: false,
  metricNotes: { views: 'Not exposed', likes: 'Score (votes)', comments: 'Comment count', shares: 'Not exposed' },
  async fetchWindow({ query }) {
    const url = 'https://lobste.rs/search.json?' + new URLSearchParams({ q: query, what: 'stories', order: 'newest' });
    const items = parse(await getJson(url));
    return { items, total: null, note: 'Lobsters returns the newest matches only, so older items in longer windows can be missing.' };
  },
};
