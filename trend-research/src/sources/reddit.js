// Reddit search needs OAuth app credentials (free to create). App-only client_credentials
// grant. Reddit has no arbitrary date range, only hour/day/week/month/year, so no prior-window baseline.
import { getJson, SourceError } from '../http.js';

export function parse(json) {
  return (json?.data?.children || [])
    .map((c) => c.data)
    .filter(Boolean)
    .map((d) => ({
      platform: 'reddit',
      kind: 'post',
      id: `reddit-${d.id}`,
      title: d.title || '',
      text: (d.selftext || '').slice(0, 400),
      url: `https://www.reddit.com${d.permalink}`,
      sourceUrl: `https://www.reddit.com${d.permalink}`,
      author: d.author || '',
      publishedAt: d.created_utc * 1000,
      metrics: { views: null, likes: d.score ?? null, comments: d.num_comments ?? null, shares: null },
    }));
}

export const reddit = {
  id: 'reddit',
  label: 'Reddit',
  description: 'Top Reddit posts matching the niche for the week or month.',
  keys: {
    required: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET'],
    optional: [],
    howTo: 'Create a free app at reddit.com/prefs/apps, then set REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET.',
  },
  supportsPriorWindow: false,
  metricNotes: { views: 'Not exposed', likes: 'Score (net votes)', comments: 'Comment count', shares: 'Not exposed' },
  async fetchWindow({ query, days, limit, env }) {
    if (!env.REDDIT_CLIENT_ID || !env.REDDIT_CLIENT_SECRET) {
      throw new SourceError('needs_auth', 'Reddit needs REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET. Create a free app at reddit.com/prefs/apps.');
    }
    const basic = Buffer.from(`${env.REDDIT_CLIENT_ID}:${env.REDDIT_CLIENT_SECRET}`).toString('base64');
    const token = await getJson('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: { authorization: `Basic ${basic}`, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
      authHint: 'Check REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET.',
    });
    const url = 'https://oauth.reddit.com/search?' + new URLSearchParams({
      q: query, sort: 'top', t: days <= 7 ? 'week' : 'month', type: 'link',
      limit: String(Math.min(limit, 100)), raw_json: '1',
    });
    const json = await getJson(url, { headers: { authorization: `Bearer ${token.access_token}` }, authHint: 'Reddit refused the token.' });
    return { items: parse(json), total: null, note: 'Reddit returns top posts for the week or month only; no prior-period baseline.' };
  },
};
