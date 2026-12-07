// Text helpers for topic extraction. Deliberately simple and deterministic.

const STOP = new Set((
  'a about above after again against all also am an and any are as at be because been before being below ' +
  'between both but by can could did do does doing down during each few for from further had has have having ' +
  'he her here hers him his how i if in into is it its itself just let me more most my myself no nor not now of ' +
  'off on once only or other our out over own same she should so some such than that the their them then there ' +
  'these they this those through to too under until up us very was we were what when where which while who whom ' +
  'why will with would you your yours yourself got get gets new one two use using used make makes made way ways ' +
  'like really think thinks know want need needs post posts thread today yesterday year years week weeks day days ' +
  'time times people best top good great help via vs etc amp https http www com ask show hn just dont doesnt ' +
  'cant isnt its via now still even much many lot lots every all any thing things something anything ' +
  'existing based simple easy fast open source sources project projects tool tools app apps repo repos github readme ' +
  'demo example examples learn learning implementation implement support supports feature features version latest ' +
  'first built build building create creating intro introduction system work works working doesnt wont'
).split(/\s+/));

export const isStop = (w) => STOP.has(w);

// Returns the cleaned token sequence (stopwords kept so bigrams can respect word order).
export function tokenize(text = '') {
  return text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9+#'\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^['-]+|['-]+$/g, ''))
    .filter((t) => t.length >= 2 && /[a-z]/.test(t));
}

// Unigrams and adjacent non-stopword bigrams for one item's text.
// Words from the niche itself are excluded because every item matches them.
export function termsFor(text, nicheWords) {
  const raw = tokenize(text);
  const terms = new Set();
  for (let i = 0; i < raw.length; i++) {
    const w = raw[i];
    if (isStop(w) || nicheWords.has(w)) continue;
    terms.add(w);
    const next = raw[i + 1];
    if (next && !isStop(next) && !nicheWords.has(next)) terms.add(`${w} ${next}`);
  }
  return terms;
}

export const nicheWordsOf = (niche) => new Set(tokenize(niche).filter((w) => !isStop(w)));
