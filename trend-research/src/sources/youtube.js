// YouTube Data API v3. Requires YOUTUBE_API_KEY. Each run uses about 200 quota units
// (search.list costs 100 units per call, and this adapter makes one search per window).
import { getJson, SourceError } from '../http.js';

export function parse(json) {
  return (json.items || []).map((v) => ({
    platform: 'youtube',
    kind: 'video',
    id: `yt-${v.id}`,
    title: v.snippet?.title || '',
    text: (v.snippet?.description || '').slice(0, 400),
    url: `https://www.youtube.com/watch?v=${v.id}`,
    sourceUrl: `https://www.youtube.com/watch?v=${v.id}`,
    author: v.snippet?.channelTitle || '',
    publishedAt: Date.parse(v.snippet?.publishedAt),
    metrics: {
      views: num(v.statistics?.viewCount),
      likes: num(v.statistics?.likeCount),
      comments: num(v.statistics?.commentCount),
      shares: null,
    },
  }));
}

const num = (s) => (s == null ? null : Number(s));

export const youtube = {
  id: 'youtube',
  label: 'YouTube',
  description: 'Videos published in the window that match the niche, sorted by views.',
  keys: {
    required: ['YOUTUBE_API_KEY'],
    optional: [],
    howTo: 'Create a YouTube Data API v3 key in Google Cloud Console and set YOUTUBE_API_KEY. Quota is 10,000 units per day by default.',
  },
  supportsPriorWindow: true,
  metricNotes: { views: 'View count', likes: 'Like count (hidden if the creator hides it)', comments: 'Comment count (if enabled)', shares: 'Not exposed' },
  async fetchWindow({ query, from, to, limit, env }) {
    if (!env.YOUTUBE_API_KEY) throw new SourceError('needs_auth', 'YouTube needs YOUTUBE_API_KEY. Create a free key in Google Cloud Console.');
    const search = await getJson('https://www.googleapis.com/youtube/v3/search?' + new URLSearchParams({
      part: 'snippet', type: 'video', order: 'viewCount', q: query,
      publishedAfter: new Date(from).toISOString(), publishedBefore: new Date(to).toISOString(),
      maxResults: String(Math.min(limit, 50)), key: env.YOUTUBE_API_KEY,
    }), { authHint: 'Check YOUTUBE_API_KEY and that the YouTube Data API is enabled.' });
    const ids = (search.items || []).map((i) => i.id?.videoId).filter(Boolean);
    if (!ids.length) return { items: [], total: 0 };
    const videos = await getJson('https://www.googleapis.com/youtube/v3/videos?' + new URLSearchParams({
      part: 'snippet,statistics', id: ids.join(','), key: env.YOUTUBE_API_KEY,
    }));
    const items = parse(videos);
    return { items, total: search.pageInfo?.totalResults ?? null, note: 'YouTube reports totalResults as an estimate.' };
  },
};
