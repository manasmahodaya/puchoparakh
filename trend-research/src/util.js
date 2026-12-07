export const DAY_MS = 24 * 60 * 60 * 1000;

// Recent window = the last `days` days. Prior window = the same length just before it.
export function buildWindows(days, now = Date.now()) {
  return {
    from: now - days * DAY_MS,
    to: now,
    priorFrom: now - 2 * days * DAY_MS,
    priorTo: now - days * DAY_MS,
  };
}

export const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const round = (x, digits = 0) => (x == null || Number.isNaN(x) ? null : Math.round(x * 10 ** digits) / 10 ** digits);

export function median(values) {
  const a = values.filter((v) => v != null).sort((x, y) => x - y);
  if (!a.length) return null;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}

export const mean = (values) => {
  const a = values.filter((v) => v != null);
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
};

export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

export function decodeEntities(s = '') {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export const inWindow = (ms, from, to) => ms != null && ms >= from && ms <= to;
