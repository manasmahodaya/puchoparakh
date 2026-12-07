// Template-based content ideas. No AI and no tokens: every factual slot is filled from the collected data,
// so an idea can only claim what the research found. AI refinement is an optional separate step (ai.js).
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function buildIdeas({ niche, days, topics, topFormat }) {
  return topics.map((t) => {
    const term = t.term;
    const n = t.recentCount;
    const platforms = t.platforms.length;
    const basis = `Based on ${n} recent item${n === 1 ? '' : 's'} across ${platforms} platform${platforms === 1 ? '' : 's'} in the last ${days} days.`;

    const hooks = [
      `Everyone is talking about ${term} in ${niche}. Here is what ${days} days of public posts show.`,
      `I went through ${n} recent conversation${n === 1 ? '' : 's'} about ${term}. Three patterns stood out.`,
      `Is ${term} worth your time for ${niche}? A straight answer in 30 seconds.`,
      `${cap(term)}: what ${niche} people keep asking`,
    ];
    if (topFormat === 'question') hooks.unshift(`A question about ${term} keeps coming up. Here is a direct answer.`);
    if (topFormat === 'tutorial') hooks.unshift(`How to use ${term} in ${niche}, step by step.`);
    if (topFormat === 'listicle') hooks.unshift(`Tips on ${term} for ${niche}, in the order people asked about them.`);

    const carousel = [
      { slide: 1, text: `Hook: ${cap(term)} is showing up in ${niche} conversations (${n} recent items).` },
      { slide: 2, text: `What people are asking or sharing about ${term}. Quote one top title from the evidence list.` },
      { slide: 3, text: `What the data shows: ${platforms} platform${platforms === 1 ? '' : 's'}, ${t.growthText}.` },
      { slide: 4, text: `One practical step a ${niche} audience can take with ${term} this week.` },
      { slide: 5, text: `Common confusion to address, based on the questions and replies in the evidence.` },
      { slide: 6, text: `Call to action: save this, or ask which part of ${term} they want covered next.` },
    ];

    const video = [
      { seconds: '0 to 3', beat: `Open with the hook: "${hooks[0]}"` },
      { seconds: '3 to 15', beat: `Context: what ${term} means for ${niche} and why it is trending now.` },
      { seconds: '15 to 35', beat: `Evidence: show one top source from the list below and explain what it says.` },
      { seconds: '35 to 45', beat: `Takeaway and call to action.` },
    ];

    return {
      topic: term,
      score: t.score,
      basis,
      hooks,
      carousel,
      video,
      sources: t.evidence.slice(0, 2).map((e) => ({ title: e.title, url: e.url, platform: e.platform })),
    };
  });
}
