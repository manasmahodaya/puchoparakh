// Content-format detection from titles and platform kind. Rule-based, so it is free and repeatable.
const QUESTION_START = /^(how|what|why|when|where|which|who|is|are|can|could|should|do|does|did|will|has|have|anyone|any|best way|need help)\b/i;

export function isQuestion(title = '') {
  const t = title.trim();
  return t.endsWith('?') || QUESTION_START.test(t);
}

export function classifyFormat(item) {
  const t = (item.title || '').toLowerCase();
  if (item.platform === 'github') return item.kind === 'repository' ? 'repository' : 'issue';
  if (item.platform === 'youtube') return 'video';
  if (item.platform === 'devto') return 'article';
  if (/^(show hn|launch|introducing|announcing|i built|i made|we built|we made|just shipped|released)\b/.test(t) ||
      /\b(launch(es|ed)?|released|introducing|announcing|v\d+(\.\d+)+)\b/.test(t)) return 'launch';
  if (/^\d+\s|\b\d+\s+(ways|tips|things|reasons|mistakes|tools|books|apps)\b|\b(top|best)\s+\d+\b/.test(t)) return 'listicle';
  if (/\b(how to|how i|guide|tutorial|step[- ]by[- ]step|walkthrough)\b/.test(t)) return 'tutorial';
  if (isQuestion(item.title)) return 'question';
  if (/\b(why|opinion|hot take|thoughts|unpopular|should|is it|rant|debate)\b/.test(t)) return 'opinion';
  return 'story';
}

export const FORMAT_LABELS = {
  question: 'Questions',
  tutorial: 'Tutorials and guides',
  listicle: 'Listicles',
  launch: 'Launches and releases',
  opinion: 'Opinions and debates',
  story: 'News and links',
  repository: 'Repositories',
  issue: 'Issues',
  video: 'Videos',
  article: 'Articles',
};
