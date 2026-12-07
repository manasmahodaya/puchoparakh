// Bluesky public post search (AT Protocol). Not verified against the live API from the
// build environment; the adapter reports needs_auth if the endpoint refuses anonymous search.
import { getJson } from '../http.js';

export function parse(json) {
  return (json.posts || []).map((p) => {
    const rkey = String(p.uri || '').split('/').pop();
    const handle = p.author?.handle || '';
    const text = p.record?.text || '';
    return {
      platform: 'bluesky',
      kind: 'post',
      id: p.uri,
      title: text.split('\n')[0].slice(0, 140),
      text,
      url: `https://bsky.app/profile/${handle}/post/${rkey}`,
      sourceUrl: `https://bsky.app/profile/${handle}/post/${rkey}`,
      author: handle,
      publishedAt: Date.parse(p.record?.createdAt || p.indexedAt),
      metrics: { views: null, likes: p.likeCount ?? null, comments: p.replyCount ?? null, shares: p.repostCount ?? null },
    };
  });
}

export const bluesky = {
  id: 'bluesky',
  label: 'Bluesky',
  description: 'Public Bluesky posts matching the niche, sorted by top engagement.',
  keys: { required: [], optional: [], howTo: 'Anonymous search is attempted first. If Bluesky refuses it, the status shows needs_auth.' },
  supportsPriorWindow: true,
  metricNotes: { views: 'Not exposed', likes: 'Likes', comments: 'Replies', shares: 'Reposts' },
  async fetchWindow({ query, from, to, limit }) {
    const url = 'https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?' + new URLSearchParams({
      q: query,
      limit: String(Math.min(limit, 100)),
      sort: 'top',
      since: new Date(from).toISOString(),
      until: new Date(to).toISOString(),
    });
    const json = await getJson(url, { authHint: 'Bluesky refused anonymous search; this adapter needs an account to be added.' });
    const items = parse(json);
    return { items, total: null, capped: items.length >= Math.min(limit, 100) };
  },
};
