// Recurring topic extraction: terms (single words and bigrams) that appear in at least `minDf`
// distinct recent items. Terms are chosen by document frequency, and a word is dropped when a
// chosen bigram already contains it, so the list does not repeat itself.
import { termsFor } from './text.js';

export function extractTopics(recentItems, nicheWords, { maxTopics = 12, minDf = 2 } = {}) {
  const termSets = new Map(recentItems.map((it) => [it.id, termsFor(`${it.title} ${it.text || ''}`, nicheWords)]));
  const df = new Map();
  for (const set of termSets.values()) for (const t of set) df.set(t, (df.get(t) || 0) + 1);

  const candidates = [...df.entries()]
    .filter(([, n]) => n >= minDf)
    .sort((a, b) => b[1] - a[1] || (b[0].includes(' ') - a[0].includes(' ')) || a[0].localeCompare(b[0]));

  const chosen = [];
  for (const [term, n] of candidates) {
    // A single word already inside a chosen bigram is redundant, and so is any term already contained in a chosen topic.
    const covered = chosen.some((c) => c.includes(' ') && c.split(' ').includes(term));
    const substring = chosen.some((c) => c.includes(term));
    if (covered || substring) continue;
    chosen.push(term);
    if (chosen.length >= maxTopics) break;
  }
  return { topics: chosen, termSets, df };
}

// Count how many items in `items` contain `term`.
export function countTerm(items, term, nicheWords) {
  let n = 0;
  for (const it of items) if (termsFor(`${it.title} ${it.text || ''}`, nicheWords).has(term)) n++;
  return n;
}
