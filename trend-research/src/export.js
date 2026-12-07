// Export helpers. Unavailable metrics are written as empty cells, never zero.
const csvCell = (v) => {
  if (v == null) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(report) {
  const header = ['platform', 'kind', 'title', 'url', 'source_url', 'author', 'published_at', 'format', 'engagement_index', 'views', 'likes', 'comments', 'shares'];
  const rows = report.items.map((it) => [
    it.platform, it.kind, it.title, it.url, it.sourceUrl, it.author,
    it.publishedAt ? new Date(it.publishedAt).toISOString() : '',
    it.format, it.engagementIndex,
    it.metrics?.views, it.metrics?.likes, it.metrics?.comments, it.metrics?.shares,
  ].map(csvCell).join(','));
  return [header.join(','), ...rows].join('\r\n') + '\r\n';
}

const md = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const na = (v) => (v == null ? 'not provided' : v);

export function toMarkdown(report) {
  const lines = [];
  lines.push(`# Trend research: ${report.niche}`, '');
  lines.push(`Window: ${report.summary.windowLabel} (${report.days} days). Created ${report.createdAt}.`, '');
  lines.push('## Sources', '', '| Platform | Status | Items | Note |', '| --- | --- | --- | --- |');
  for (const s of report.platformStats) lines.push(`| ${md(s.label)} | ${s.status} | ${s.recentCount} | ${md(s.reason || s.note || '')} |`);
  lines.push('', '## Ranked topics', '', '| Topic | Score | Confidence | Recent | Prior | Growth |', '| --- | --- | --- | --- | --- | --- |');
  for (const t of report.topics) lines.push(`| ${md(t.term)} | ${t.score} | ${t.confidence} | ${t.recentCount} | ${na(t.priorCount)} | ${t.growthPct == null ? 'n/a' : t.growthPct + '%'} |`);
  lines.push('', '### How scores are calculated', '');
  for (const m of report.methodology) lines.push(`- **${m.name}.** ${m.text}`);
  lines.push('', '## Popular questions', '');
  for (const q of report.questions) lines.push(`- ${md(q.title)} (${q.platform}, ${new Date(q.publishedAt).toISOString().slice(0, 10)}): ${q.sourceUrl}`);
  lines.push('', '## Content ideas (templates, no AI)', '');
  for (const idea of report.ideas) {
    lines.push(`### ${idea.topic}`, '', idea.basis, '');
    lines.push('Hooks:', ...idea.hooks.map((h) => `- ${h}`), '');
    lines.push('Carousel:', ...idea.carousel.map((c) => `${c.slide}. ${c.text}`), '');
    lines.push('Video:', ...idea.video.map((v) => `- ${v.seconds}s: ${v.beat}`), '');
  }
  if (report.ai?.status === 'ok') {
    lines.push('## AI-refined hooks', '', `Model: ${report.ai.model}`, '', ...report.ai.hooks.map((h) => `- ${h}`), '');
  }
  lines.push('## Notices', '', ...report.notices.map((n) => `- ${n}`), '');
  lines.push('## Items', '', '| Date | Platform | Title | Source | Engagement index |', '| --- | --- | --- | --- | --- |');
  for (const it of report.items.slice(0, 100)) {
    lines.push(`| ${new Date(it.publishedAt).toISOString().slice(0, 10)} | ${it.platform} | ${md(it.title)} | ${it.sourceUrl} | ${it.engagementIndex ?? 'n/a'} |`);
  }
  return lines.join('\n') + '\n';
}
