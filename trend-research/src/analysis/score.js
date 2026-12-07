// Transparent topic score (0-100). Five components, each scaled 0-100, combined as a weighted average.
// A component with no data is left out and the remaining weights are rescaled; "coverage" reports how much
// of the weight was actually available.
export const WEIGHTS = {
  volume: 0.25,     // how many recent items mention the topic (log scale, relative to the strongest topic)
  growth: 0.25,     // recent vs prior-period mentions on platforms that support historical comparison
  engagement: 0.25, // average normalised engagement of the items that mention the topic
  breadth: 0.15,    // share of searched platforms where the topic appears
  momentum: 0.10,   // share of mentions in the later half of the window
};

export const COMPONENT_LABELS = {
  volume: 'Volume',
  growth: 'Growth vs prior period',
  engagement: 'Engagement',
  breadth: 'Platform breadth',
  momentum: 'Momentum',
};

const clamp = (x) => Math.max(0, Math.min(100, x));

// input: { recentCount, maxRecentCount, histRecentCount, priorCount (null = no baseline),
//          engagement (0..1|null), platformCount, platformsSearched, lateShare (0..1), days, approximate }
export function scoreTopic(input) {
  const components = {};

  components.volume = {
    value: input.recentCount > 0 ? Math.round(100 * Math.log1p(input.recentCount) / Math.log1p(Math.max(input.maxRecentCount, input.recentCount))) : 0,
    detail: `${input.recentCount} recent item${input.recentCount === 1 ? '' : 's'} mention this topic`,
  };

  if (input.priorCount != null) {
    const ratio = (input.histRecentCount + 1) / (input.priorCount + 1);
    components.growth = {
      value: Math.round(clamp(50 + 25 * Math.log2(ratio))),
      detail: `${input.histRecentCount} now vs ${input.priorCount} in the prior period (ratio ${ratio.toFixed(2)}x)${input.approximate ? ' · prior count is a capped sample' : ''}`,
    };
  } else {
    components.growth = { value: null, detail: 'No historical baseline: none of the searched platforms support a prior-period query' };
  }

  components.engagement = input.engagement == null
    ? { value: null, detail: 'No engagement metrics on the matching items' }
    : { value: Math.round(100 * input.engagement), detail: `Average normalised engagement ${input.engagement.toFixed(2)} (0 to 1)` };

  components.breadth = {
    value: input.platformsSearched > 0 ? Math.round(100 * input.platformCount / input.platformsSearched) : 0,
    detail: `Appears on ${input.platformCount} of ${input.platformsSearched} searched platform${input.platformsSearched === 1 ? '' : 's'}`,
  };

  components.momentum = input.lateShare == null
    ? { value: null, detail: 'No dated items' }
    : { value: Math.round(100 * input.lateShare), detail: `${Math.round(100 * input.lateShare)}% of mentions fall in the later half of the ${input.days}-day window` };

  let weighted = 0;
  let available = 0;
  for (const [key, weight] of Object.entries(WEIGHTS)) {
    const c = components[key];
    c.weight = weight;
    c.label = COMPONENT_LABELS[key];
    if (c.value == null) { c.used = false; continue; }
    c.used = true;
    weighted += weight * c.value;
    available += weight;
  }
  const score = available > 0 ? Math.round(weighted / available) : 0;
  const coverage = Math.round(100 * available) / 100;

  // "higher" needs several mentions, most of the score backed by data, and agreement across at least two platforms.
  let confidence = 'low';
  if (input.recentCount >= 5 && coverage >= 0.8 && input.platformCount >= 2) confidence = 'higher';
  else if (input.recentCount >= 3 && coverage >= 0.6) confidence = 'moderate';

  return { score, coverage, confidence, components };
}
