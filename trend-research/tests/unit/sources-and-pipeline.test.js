// Parser tests use hand-written fixtures in the documented response shapes. They are not live data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse as parseHn } from '../../src/sources/hackernews.js';
import { parse as parseSo } from '../../src/sources/stackexchange.js';
import { parse as parseDevto } from '../../src/sources/devto.js';
import { parse as parseLobsters } from '../../src/sources/lobsters.js';
import { parse as parseBsky } from '../../src/sources/bluesky.js';
import { parse as parseReddit } from '../../src/sources/reddit.js';
import { parse as parseYt } from '../../src/sources/youtube.js';
import { parseRepos, parseIssues } from '../../src/sources/github.js';
import { runResearch } from '../../src/research.js';
import { DAY_MS } from '../../src/util.js';
import { SOURCES, catalog } from '../../src/sources/index.js';
import { SourceError } from '../../src/http.js';

test('hackernews parser keeps points and comments as likes and comments, and leaves views null', () => {
  const [it] = parseHn({ hits: [{ objectID: '42', title: 'Vector DB launch', url: 'https://ex.com/a', author: 'ann', created_at_i: 1_700_000_000, points: 120, num_comments: 33 }] });
  assert.equal(it.platform, 'hackernews');
  assert.equal(it.url, 'https://ex.com/a');
  assert.equal(it.sourceUrl, 'https://news.ycombinator.com/item?id=42');
  assert.equal(it.publishedAt, 1_700_000_000_000);
  assert.deepEqual(it.metrics, { views: null, likes: 120, comments: 33, shares: null });
});

test('stack exchange parser maps view_count to views and answer_count to comments', () => {
  const [it] = parseSo({ items: [{ question_id: 7, title: 'Why &#39;x&#39; fails &amp; how', link: 'https://so/q/7', creation_date: 1_700_000_000, score: 5, answer_count: 2, view_count: 900, owner: { display_name: 'bo' } }] });
  assert.equal(it.title, "Why 'x' fails & how");
  assert.deepEqual(it.metrics, { views: 900, likes: 5, comments: 2, shares: null });
});

test('dev.to, Lobsters and Bluesky parsers map documented fields', () => {
  const [d] = parseDevto([{ id: 3, title: 'T', description: 'd', url: 'https://dev.to/x', user: { username: 'u' }, published_at: '2026-12-01T10:00:00Z', positive_reactions_count: 9, comments_count: 1 }]);
  assert.equal(d.metrics.likes, 9);
  const [l] = parseLobsters([{ short_id: 'abc', title: 'L', url: 'https://l.ex', comments_url: 'https://lobste.rs/s/abc', submitter_user: 'sam', created_at: '2026-12-01T10:00:00Z', score: 12, comment_count: 4 }]);
  assert.equal(l.author, 'sam');
  assert.equal(l.sourceUrl, 'https://lobste.rs/s/abc');
  const [b] = parseBsky({ posts: [{ uri: 'at://did:plc:1/app.bsky.feed.post/3kx', author: { handle: 'h.bsky.social' }, record: { text: 'Hello world\nmore', createdAt: '2026-12-01T10:00:00Z' }, likeCount: 3, replyCount: 1, repostCount: 2 }] });
  assert.equal(b.url, 'https://bsky.app/profile/h.bsky.social/post/3kx');
  assert.deepEqual(b.metrics, { views: null, likes: 3, comments: 1, shares: 2 });
  assert.equal(b.title, 'Hello world');
});

test('reddit and youtube parsers keep only the metrics each platform exposes', () => {
  const [r] = parseReddit({ data: { children: [{ data: { id: 'z1', title: 'R', permalink: '/r/x/comments/z1/r/', created_utc: 1_700_000_000, score: 44, num_comments: 9, author: 'a' } }] } });
  assert.equal(r.url, 'https://www.reddit.com/r/x/comments/z1/r/');
  assert.deepEqual(r.metrics, { views: null, likes: 44, comments: 9, shares: null });
  const [y] = parseYt({ items: [{ id: 'v1', snippet: { title: 'Y', description: '', channelTitle: 'c', publishedAt: '2026-12-01T10:00:00Z' }, statistics: { viewCount: '5000', likeCount: '50' } }] });
  assert.deepEqual(y.metrics, { views: 5000, likes: 50, comments: null, shares: null });
});

test('github parsers: repos use stars as likes and forks as shares; issues use comments', () => {
  const [repo] = parseRepos({ items: [{ id: 1, full_name: 'a/b', description: 'd', html_url: 'https://github.com/a/b', owner: { login: 'a' }, created_at: '2026-12-01T10:00:00Z', stargazers_count: 300, forks_count: 20 }] });
  assert.deepEqual(repo.metrics, { views: null, likes: 300, comments: null, shares: 20 });
  const [issue] = parseIssues({ items: [{ id: 2, title: 'bug', body: 'x', html_url: 'https://github.com/a/b/issues/2', user: { login: 'u' }, created_at: '2026-12-01T10:00:00Z', comments: 7, reactions: { total_count: 4 } }] });
  assert.deepEqual(issue.metrics, { views: null, likes: 4, comments: 7, shares: null });
});

test('catalog reports key status without exposing values', () => {
  const cat = catalog({ REDDIT_CLIENT_ID: 'secret-id' });
  const reddit = cat.find((c) => c.id === 'reddit');
  assert.equal(reddit.configured, false);
  assert.deepEqual(reddit.keys.requiredPresent.map((k) => k.set), [true, false]);
  assert.ok(!JSON.stringify(cat).includes('secret-id'));
  assert.equal(SOURCES.length, 8);
});

// Synthetic pipeline check: two sources, one with a prior-period baseline and one without.
test('runResearch combines recent and prior windows, scores topics and reports missing history', async () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const days = 7;
  const recentAt = (d) => now - d * DAY_MS;
  const priorAt = (d) => now - (7 + d) * DAY_MS;
  const repo = (id, title, ms, stars) => ({ platform: 'alpha', kind: 'repository', id, title, text: '', url: `https://x/${id}`, sourceUrl: `https://x/${id}`, author: '', publishedAt: ms, metrics: { views: null, likes: stars, comments: null, shares: null } });
  const fakeAlpha = {
    id: 'alpha', label: 'Alpha', supportsPriorWindow: true, keys: { required: [], optional: [] },
    async fetchWindow({ from, to }) {
      if (from === now - 7 * DAY_MS) return { items: [repo('a1', 'Rust sandbox runtime', recentAt(1), 80), repo('a2', 'Rust sandbox tooling', recentAt(2), 5), repo('a3', 'Rust sandbox cli', recentAt(6), 1)], total: 3 };
      return { items: [repo('p1', 'Rust sandbox baseline', priorAt(1), 2)], total: 1 };
    },
  };
  const fakeBeta = {
    id: 'beta', label: 'Beta', supportsPriorWindow: false, keys: { required: [], optional: [] },
    async fetchWindow() { throw new SourceError('needs_auth', 'Beta needs BETA_KEY.'); },
  };
  const report = await runResearch({ niche: 'rust', days, platforms: ['alpha', 'beta'], ai: false }, { sources: [fakeAlpha, fakeBeta], env: {}, now });

  assert.equal(report.summary.recentItemCount, 3);
  assert.deepEqual(report.summary.historicalPlatforms, ['alpha']);
  const beta = report.platformStats.find((s) => s.id === 'beta');
  assert.equal(beta.status, 'needs_auth');
  assert.match(beta.reason, /BETA_KEY/);
  const top = report.topics.find((t) => t.term === 'sandbox');
  assert.ok(top, 'recurring topic found');
  assert.equal(top.recentCount, 3);
  assert.equal(top.priorCount, 1);
  assert.equal(top.growthPct, 200);
  assert.equal(top.platforms.length, 1);
  assert.equal(top.confidence, 'moderate', 'one platform cannot reach higher confidence');
  assert.ok(report.notices.some((n) => /Beta/.test(n)));
  // Timeline counts must add up to the recent item count.
  const total = report.timeline.reduce((s, d) => s + Object.values(d.counts).reduce((a, b) => a + b, 0), 0);
  assert.equal(total, 3);
  assert.equal(report.ai.status, 'off');
  assert.ok(report.methodology.length >= 6);
});

test('AI refinement is skipped without a key and never runs unless requested', async () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const src = { id: 'alpha', label: 'Alpha', supportsPriorWindow: false, keys: { required: [], optional: [] }, async fetchWindow() { return { items: [] }; } };
  const r1 = await runResearch({ niche: 'rust', days: 7, platforms: ['alpha'], ai: true }, { sources: [src], env: {}, now });
  assert.equal(r1.ai.status, 'no_key');
  let called = false;
  const r2 = await runResearch({ niche: 'rust', days: 7, platforms: ['alpha'], ai: true }, { sources: [src], env: { ANTHROPIC_API_KEY: 'k' }, now, aiRefiner: async () => { called = true; return {}; } });
  assert.equal(r2.ai.status, 'skipped', 'no topics means nothing to refine');
  assert.equal(called, false);
});
