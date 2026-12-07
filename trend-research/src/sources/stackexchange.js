// Stack Overflow questions via the Stack Exchange API 2.3 (no key for low volume; STACKEXCHANGE_KEY raises quota).
import { getJson } from '../http.js';
import { decodeEntities } from '../util.js';

export function parse(json) {
  return (json.items || []).map((q) => ({
    platform: 'stackexchange',
    kind: 'question',
    id: `so-${q.question_id}`,
    title: decodeEntities(q.title),
    text: '',
    url: q.link,
    sourceUrl: q.link,
    author: q.owner?.display_name || '',
    publishedAt: q.creation_date * 1000,
    metrics: { views: q.view_count ?? null, likes: q.score ?? null, comments: q.answer_count ?? null, shares: null },
  }));
}

export const stackexchange = {
  id: 'stackexchange',
  label: 'Stack Overflow',
  description: 'Questions matching the niche by votes. Good for developer and technical niches.',
  keys: { required: [], optional: ['STACKEXCHANGE_KEY'], howTo: 'No key needed for light use. Optional STACKEXCHANGE_KEY raises the daily quota.' },
  supportsPriorWindow: true,
  metricNotes: { views: 'View count', likes: 'Score (votes)', comments: 'Answer count', shares: 'Not exposed' },
  async fetchWindow({ query, from, to, limit, env }) {
    const params = {
      order: 'desc', sort: 'votes', q: query, site: 'stackoverflow',
      fromdate: String(Math.floor(from / 1000)), todate: String(Math.floor(to / 1000)),
      pagesize: String(Math.min(limit, 100)), filter: 'default',
    };
    if (env.STACKEXCHANGE_KEY) params.key = env.STACKEXCHANGE_KEY;
    const json = await getJson('https://api.stackexchange.com/2.3/search/advanced?' + new URLSearchParams(params));
    const items = parse(json);
    // The API does not return a total, only has_more, so the count is a sample when has_more is true.
    return { items, total: json.has_more ? null : items.length, capped: Boolean(json.has_more) };
  },
};
