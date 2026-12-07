// Turns collected items into the report: topics, scores, formats, questions, emerging
// conversations, timeline, platform comparison and content ideas. Pure function; no I/O.
import { addEngagement, rawEngagement } from './engagement.js';
import { classifyFormat, isQuestion, FORMAT_LABELS } from './formats.js';
import { nicheWordsOf, termsFor } from './text.js';
import { extractTopics } from './topics.js';
import { scoreTopic, WEIGHTS } from './score.js';
import { buildIdeas } from './ideas.js';
import { isoDay, median, DAY_MS } from '../util.js';

export const METHODOLOGY = [
  {
    name: 'Recent window and prior window',
    text: 'The recent window is the last N days (7, 14 or 30). The prior window is the same length immediately before it. Only platforms that support a date range can be compared with the prior window.',
  },
  {
    name: 'Topics',
    text: 'Topics are single words or two-word phrases that appear in at least two distinct recent items. Niche words are excluded because every item matches them. Stopwords are removed.',
  },
  {
    name: 'Engagement index (0 to 1)',
    text: 'For each metric (views, likes, comments, shares), value is scaled as log(1 + value) divided by log(1 + the largest value of that metric on the same platform). An item index is the average of its available metric indexes. Metrics a platform does not expose are left out, never estimated.',
  },
  {
    name: 'Volume (25%)',
    text: 'log(1 + recent mentions) divided by log(1 + the most mentioned topic), scaled to 0 to 100.',
  },
  {
    name: 'Growth vs prior period (25%)',
    text: 'Uses only platforms with a prior-period query. Ratio = (recent mentions + 1) / (prior mentions + 1). Score = clamp(50 + 25 × log2(ratio), 0, 100). A flat topic scores 50, doubling scores 75, halving scores 25. Left out when no platform has a baseline.',
  },
  {
    name: 'Engagement (25%)',
    text: 'Average engagement index of the recent items that mention the topic, scaled to 0 to 100.',
  },
  {
    name: 'Platform breadth (15%)',
    text: 'Platforms where the topic appears, divided by the number of platforms that searched successfully, scaled to 0 to 100.',
  },
  {
    name: 'Momentum (10%)',
    text: 'Share of the topic\'s recent mentions published in the later half of the window, scaled to 0 to 100.',
  },
  {
    name: 'Final score',
    text: 'Weighted average of the available components. If a component has no data its weight is removed and the rest are rescaled, so coverage shows how much of the score is based on data. Confidence: higher needs at least 5 mentions and 80% coverage; moderate needs 3 mentions and 60% coverage; otherwise low.',
  },
];

const METRIC_KEYS = ['views', 'likes', 'comments', 'shares'];

export function analyze({ niche, days, win, now = Date.now(), sources }) {
  const okSources = sources.filter((s) => s.status === 'ok');
  const histSources = okSources.filter((s) => s.prior && !s.priorError);
  const histIds = new Set(histSources.map((s) => s.id));

  // Recent items, de-duplicated by URL (the same link can appear through two platform queries).
  const seen = new Set();
  const recentItems = [];
  for (const s of sources) for (const it of s.items) {
    const key = it.url || it.id;
    if (seen.has(key)) continue;
    seen.add(key);
    recentItems.push(it);
  }
  addEngagement(recentItems);
  const priorItems = histSources.flatMap((s) => s.prior.items);

  const nicheWords = nicheWordsOf(niche);
  const { topics: terms, termSets } = extractTopics(recentItems, nicheWords, { maxTopics: 12, minDf: 2 });
  const priorTermSets = priorItems.map((it) => termsFor(`${it.title} ${it.text || ''}`, nicheWords));
  const midpoint = win.from + (win.to - win.from) / 2;
  const maxRecentCount = Math.max(0, ...terms.map((t) => [...termSets.values()].filter((set) => set.has(t)).length));

  const topics = terms.map((term) => {
    const matches = recentItems.filter((it) => termSets.get(it.id).has(term));
    const histMatches = matches.filter((it) => histIds.has(it.platform));
    const priorCount = histSources.length ? priorTermSets.filter((set) => set.has(term)).length : null;
    const approximate = histSources.some((s) => s.priorCapped);
    const engagementVals = matches.map((it) => it.engagementIndex).filter((v) => v != null);
    const engagement = engagementVals.length ? engagementVals.reduce((a, b) => a + b, 0) / engagementVals.length : null;
    const platforms = [...new Set(matches.map((it) => it.platform))];
    const dated = matches.filter((it) => it.publishedAt != null);
    const lateShare = dated.length ? dated.filter((it) => it.publishedAt >= midpoint).length / dated.length : null;

    const scored = scoreTopic({
      recentCount: matches.length,
      maxRecentCount,
      histRecentCount: histMatches.length,
      priorCount,
      engagement,
      platformCount: platforms.length,
      platformsSearched: okSources.length,
      lateShare,
      days,
      approximate,
    });

    let growthText = 'No historical baseline';
    let growthPct = null;
    if (priorCount != null) {
      growthText = `${histMatches.length} now vs ${priorCount} in the prior period`;
      if (priorCount > 0) growthPct = Math.round((100 * (histMatches.length - priorCount)) / priorCount);
    }

    const evidence = [...matches]
      .sort((a, b) => (b.engagementIndex ?? -1) - (a.engagementIndex ?? -1) || (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
      .slice(0, 10)
      .map(evidenceRow);

    return {
      term,
      kind: term.includes(' ') ? 'phrase' : 'word',
      score: scored.score,
      confidence: scored.confidence,
      coverage: scored.coverage,
      components: scored.components,
      recentCount: matches.length,
      priorCount,
      histRecentCount: histMatches.length,
      growthPct,
      growthText,
      engagement: engagement == null ? null : Math.round(engagement * 1000) / 1000,
      lateShare: lateShare == null ? null : Math.round(lateShare * 100) / 100,
      platforms,
      evidence,
    };
  }).sort((a, b) => b.score - a.score || b.recentCount - a.recentCount || a.term.localeCompare(b.term));

  // Content formats
  for (const it of recentItems) it.format = classifyFormat(it);
  const formatMap = new Map();
  for (const it of recentItems) {
    const f = formatMap.get(it.format) || { format: it.format, label: FORMAT_LABELS[it.format] || it.format, count: 0, engVals: [] };
    f.count++;
    if (it.engagementIndex != null) f.engVals.push(it.engagementIndex);
    formatMap.set(it.format, f);
  }
  const formats = [...formatMap.values()]
    .map((f) => ({
      format: f.format,
      label: f.label,
      count: f.count,
      share: recentItems.length ? Math.round((100 * f.count) / recentItems.length) : 0,
      avgEngagement: f.engVals.length ? Math.round((1000 * f.engVals.reduce((a, b) => a + b, 0)) / f.engVals.length) / 1000 : null,
    }))
    .sort((a, b) => b.count - a.count);
  const topFormat = formats[0]?.format || null;

  // Popular questions
  const questions = recentItems
    .filter((it) => isQuestion(it.title))
    .sort((a, b) => (b.engagementIndex ?? -1) - (a.engagementIndex ?? -1) || (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
    .slice(0, 10)
    .map(evidenceRow);

  // Emerging conversations: rule-based, each entry states the data behind it.
  const emerging = [];
  for (const t of topics) {
    if (t.priorCount != null && t.histRecentCount >= 2 && t.priorCount > 0 && t.histRecentCount / t.priorCount >= 2) {
      emerging.push({ kind: 'growth', topic: t.term, text: `Mentions rose from ${t.priorCount} to ${t.histRecentCount} on platforms with history.` });
    } else if (t.priorCount == null && t.recentCount >= 3 && (t.lateShare ?? 0) >= 0.6) {
      emerging.push({ kind: 'concentrated', topic: t.term, text: `${t.recentCount} mentions, ${Math.round(100 * t.lateShare)}% in the latest half of the window. No prior baseline to compare.` });
    }
  }
  const last48h = now - 2 * DAY_MS;
  const rising = recentItems
    .filter((it) => it.publishedAt >= last48h && (it.engagementIndex ?? 0) >= 0.7)
    .sort((a, b) => b.engagementIndex - a.engagementIndex)
    .slice(0, 5)
    .map((it) => ({ kind: 'rising-item', topic: null, text: `${it.title}`, url: it.url, platform: it.platform, publishedAt: it.publishedAt }));
  const emergingAll = [...emerging, ...rising].slice(0, 12);

  // Timeline: items per day per platform
  const dayKeys = [];
  for (let d = 0; d <= days; d++) dayKeys.push(isoDay(win.from + d * DAY_MS));
  const timeline = dayKeys.map((day) => ({ day, counts: {} }));
  const dayIndex = new Map(dayKeys.map((d, i) => [d, i]));
  for (const it of recentItems) {
    const i = dayIndex.get(isoDay(it.publishedAt));
    if (i == null) continue;
    timeline[i].counts[it.platform] = (timeline[i].counts[it.platform] || 0) + 1;
  }

  // Per-platform comparison, including historical change where a prior window exists.
  const platformStats = sources.map((s) => {
    const priorCount = s.prior ? (s.prior.items.length) : null;
    const recentCount = s.items.length;
    let growthPct = null;
    if (priorCount != null && priorCount > 0) growthPct = Math.round((100 * (recentCount - priorCount)) / priorCount);
    const rawRecent = rawEngagement(s.items);
    const rawPrior = s.prior ? rawEngagement(s.prior.items) : null;
    return {
      id: s.id,
      label: s.label,
      status: s.status,
      reason: s.reason,
      note: s.note,
      recentCount,
      reportedTotal: s.total,
      capped: Boolean(s.capped),
      priorCount,
      priorCapped: Boolean(s.priorCapped),
      priorError: s.priorError || null,
      growthPct,
      rawEngagementRecent: rawRecent,
      rawEngagementPrior: rawPrior,
      medianLikes: median(s.items.map((i) => i.metrics.likes)),
      medianComments: median(s.items.map((i) => i.metrics.comments)),
      medianViews: median(s.items.map((i) => i.metrics.views)),
      medianShares: median(s.items.map((i) => i.metrics.shares)),
      metricsAvailable: METRIC_KEYS.filter((k) => s.items.some((i) => i.metrics[k] != null)),
    };
  });

  const notices = [];
  for (const s of sources) {
    if (s.status !== 'ok') notices.push(`${s.label}: not searched. ${s.reason}`);
    else if (s.note) notices.push(`${s.label}: ${s.note}`);
  }
  if (okSources.length && recentItems.length === 0) notices.push('No items matched in the window. Try a broader niche or a longer period.');
  if (!histSources.length) notices.push('Historical comparison is unavailable: no searched platform supports a prior-period query.');
  else if (histSources.length < okSources.length) notices.push('Growth compares only platforms with a prior-period query. Others are shown as recent-only.');
  if (histSources.some((s) => s.priorCapped)) notices.push('Some prior-period counts are capped samples, so growth figures are approximate.');
  if (recentItems.length && recentItems.length < 2) notices.push('Too few items to find recurring topics.');

  const ideaTopics = topics.slice(0, 5).map((t) => ({ ...t, term: t.term, platforms: t.platforms, growthText: t.growthText, evidence: t.evidence }));
  const ideas = buildIdeas({ niche, days, topics: ideaTopics, topFormat: topFormat });

  const items = recentItems
    .sort((a, b) => (b.engagementIndex ?? -1) - (a.engagementIndex ?? -1) || (b.publishedAt ?? 0) - (a.publishedAt ?? 0))
    .slice(0, 300)
    .map((it) => ({
      id: it.id,
      platform: it.platform,
      kind: it.kind,
      title: it.title,
      url: it.url,
      sourceUrl: it.sourceUrl || it.url,
      author: it.author,
      publishedAt: it.publishedAt,
      format: it.format,
      engagementIndex: it.engagementIndex,
      metrics: it.metrics,
    }));

  return {
    summary: {
      windowFrom: win.from,
      windowTo: win.to,
      windowLabel: `${isoDay(win.from)} to ${isoDay(win.to)}`,
      recentItemCount: recentItems.length,
      priorItemCount: priorItems.length,
      sourcesSearched: sources.length,
      sourcesReturning: okSources.filter((s) => s.items.length > 0).length,
      historicalPlatforms: histSources.map((s) => s.id),
      topTopic: topics[0]?.term || null,
    },
    topics,
    formats,
    questions,
    emerging: emergingAll,
    timeline,
    platformStats,
    ideas,
    items,
    notices,
    weights: WEIGHTS,
    methodology: METHODOLOGY,
  };
}

function evidenceRow(it) {
  return {
    title: it.title,
    url: it.url,
    sourceUrl: it.sourceUrl || it.url,
    platform: it.platform,
    kind: it.kind,
    author: it.author,
    publishedAt: it.publishedAt,
    format: it.format,
    engagementIndex: it.engagementIndex ?? null,
    metrics: it.metrics,
  };
}
