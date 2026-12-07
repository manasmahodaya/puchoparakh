// Engagement normalisation.
// Metrics are not comparable across platforms (a Reddit score and a YouTube view count differ by orders of
// magnitude), so each metric is scaled against the largest value seen on the same platform, on a log scale:
//   index(metric) = log(1 + value) / log(1 + max value of that metric on that platform)
// An item's engagementIndex is the average of its available metric indexes (0..1), or null if none are available.
import { round } from '../util.js';

export const METRICS = ['views', 'likes', 'comments', 'shares'];

export function addEngagement(items) {
  const maxLog = {};
  for (const it of items) {
    for (const m of METRICS) {
      const v = it.metrics?.[m];
      if (v == null) continue;
      const key = `${it.platform}|${m}`;
      maxLog[key] = Math.max(maxLog[key] ?? 0, Math.log1p(v));
    }
  }
  for (const it of items) {
    const parts = [];
    for (const m of METRICS) {
      const v = it.metrics?.[m];
      if (v == null) continue;
      const top = maxLog[`${it.platform}|${m}`] ?? 0;
      parts.push(top > 0 ? Math.log1p(v) / top : 0);
    }
    it.engagementIndex = parts.length ? round(parts.reduce((s, p) => s + p, 0) / parts.length, 3) : null;
  }
  return items;
}

// Raw engagement total (likes + comments + shares). Views are left out because not all platforms expose them.
export function rawEngagement(items) {
  let total = 0;
  let known = 0;
  for (const it of items) {
    for (const m of ['likes', 'comments', 'shares']) {
      const v = it.metrics?.[m];
      if (v != null) { total += v; known++; }
    }
  }
  return known ? total : null;
}
