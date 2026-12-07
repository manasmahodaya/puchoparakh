import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addEngagement, rawEngagement } from '../../src/analysis/engagement.js';
import { classifyFormat, isQuestion } from '../../src/analysis/formats.js';
import { scoreTopic, WEIGHTS } from '../../src/analysis/score.js';

const it = (platform, metrics, title = 'x') => ({ platform, title, metrics });

test('engagement index is scaled within each platform and skips unavailable metrics', () => {
  const items = [
    it('reddit', { views: null, likes: 1000, comments: 10, shares: null }),
    it('reddit', { views: null, likes: 10, comments: 0, shares: null }),
    it('youtube', { views: 5_000_000, likes: null, comments: null, shares: null }),
  ];
  addEngagement(items);
  // Item 0 holds the platform maximum for both likes and comments, so its index is 1.
  assert.equal(items[0].engagementIndex, 1);
  // Item 1: likes = log1p(10)/log1p(1000) ≈ 0.347, comments = 0, so the mean is ≈ 0.173.
  assert.ok(Math.abs(items[1].engagementIndex - 0.1736) < 0.001, String(items[1].engagementIndex));
  assert.equal(items[2].engagementIndex, 1, 'only metric on its platform is its maximum');
});

test('an item with no metrics gets a null engagement index instead of zero', () => {
  const items = [it('github', { views: null, likes: null, comments: null, shares: null })];
  addEngagement(items);
  assert.equal(items[0].engagementIndex, null);
});

test('rawEngagement sums likes, comments and shares but never views', () => {
  const items = [
    it('youtube', { views: 999999, likes: 5, comments: 1, shares: null }),
    it('reddit', { views: null, likes: 2, comments: null, shares: null }),
  ];
  assert.equal(rawEngagement(items), 8);
  assert.equal(rawEngagement([it('x', { views: 4, likes: null, comments: null, shares: null })]), null);
});

test('format classification follows the documented rules', () => {
  assert.equal(classifyFormat({ platform: 'hackernews', title: 'Show HN: a tiny index' }), 'launch');
  assert.equal(classifyFormat({ platform: 'reddit', title: '7 tips for better retrieval' }), 'listicle');
  assert.equal(classifyFormat({ platform: 'reddit', title: 'How to chunk PDFs' }), 'tutorial');
  assert.equal(classifyFormat({ platform: 'stackexchange', title: 'Why is recall low?' }), 'question');
  assert.equal(classifyFormat({ platform: 'github', kind: 'repository', title: 'a/b' }), 'repository');
  assert.equal(classifyFormat({ platform: 'reddit', title: 'Company announces funding round' }), 'story');
  assert.equal(isQuestion('can I use this offline'), true);
  assert.equal(isQuestion('Best vector store'), false);
});

test('score uses all weights when every component has data and stays within 0 to 100', () => {
  const r = scoreTopic({ recentCount: 10, maxRecentCount: 10, histRecentCount: 10, priorCount: 10, engagement: 0.5, platformCount: 3, platformsSearched: 3, lateShare: 0.5, days: 7 });
  assert.equal(r.coverage, 1);
  assert.equal(r.components.growth.value, 50, 'flat growth is 50');
  assert.equal(r.components.engagement.value, 50);
  assert.equal(r.components.breadth.value, 100);
  // 0.25×100 + 0.25×50 + 0.25×50 + 0.15×100 + 0.10×50 = 70
  assert.equal(r.score, 70);
  assert.ok(r.score >= 0 && r.score <= 100);
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0).toFixed(2), '1.00');
});

test('missing components are removed and weights rescaled, lowering coverage', () => {
  const r = scoreTopic({ recentCount: 4, maxRecentCount: 4, histRecentCount: 0, priorCount: null, engagement: null, platformCount: 1, platformsSearched: 2, lateShare: 0.75, days: 14 });
  assert.equal(r.components.growth.used, false);
  assert.equal(r.components.engagement.used, false);
  assert.equal(r.coverage, 0.5);
  assert.equal(r.confidence, 'low');
});

test('growth component rises when recent mentions outpace the prior period', () => {
  const base = { recentCount: 8, maxRecentCount: 8, engagement: 0.5, platformCount: 2, platformsSearched: 2, lateShare: 0.5, days: 7 };
  const up = scoreTopic({ ...base, histRecentCount: 8, priorCount: 2 }).components.growth.value;
  const down = scoreTopic({ ...base, histRecentCount: 2, priorCount: 8 }).components.growth.value;
  assert.ok(up > 50 && down < 50, `up ${up} down ${down}`);
});

test('confidence needs at least two platforms for "higher"', () => {
  const one = scoreTopic({ recentCount: 9, maxRecentCount: 9, histRecentCount: 9, priorCount: 9, engagement: 0.5, platformCount: 1, platformsSearched: 1, lateShare: 0.5, days: 7 });
  assert.equal(one.confidence, 'moderate');
});
