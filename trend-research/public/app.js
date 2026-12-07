// Dashboard client. Builds every view with DOM nodes and textContent, because titles and text
// come from third-party platforms and must never be interpreted as HTML.

const COLORS = {
  github: '#0b6e69', hackernews: '#b35a0e', stackexchange: '#5b4b9a', devto: '#3e5c76',
  lobsters: '#7a4b2e', bluesky: '#2b7a96', reddit: '#a3383e', youtube: '#67702a',
};
const LABELS = {
  github: 'GitHub', hackernews: 'Hacker News', stackexchange: 'Stack Overflow', devto: 'dev.to',
  lobsters: 'Lobsters', bluesky: 'Bluesky', reddit: 'Reddit', youtube: 'YouTube',
};
const METRICS = ['views', 'likes', 'comments', 'shares'];
const METRIC_NAMES = { views: 'Views', likes: 'Likes', comments: 'Comments', shares: 'Shares' };

const state = { catalog: null, report: null, filter: new Set(), library: [] };

// ---------- helpers ----------
const $ = (sel) => document.querySelector(sel);

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  for (const kid of kids.flat()) if (kid) el.append(kid);
  return el;
}

const fmtDate = (ms) => (ms == null ? '—' : new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }));
const fmtNum = (n) => (n == null ? '—' : Number(n).toLocaleString());
const pct = (n) => (n == null ? 'n/a' : `${n > 0 ? '+' : ''}${n}%`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function statusPill(status) {
  const ok = status === 'ok';
  const text = { ok: 'Searched', needs_auth: 'Needs key', rate_limited: 'Rate limited', unavailable: 'Unavailable', error: 'Error' }[status] || status;
  return h('span', { class: `status-pill ${ok ? 'ok' : 'bad'}`, text });
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'content-type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

function setStatus(text) { $('#status').textContent = text || ''; }

// ---------- brief form ----------
function renderPlatforms() {
  const box = $('#platform-fields');
  box.replaceChildren(h('legend', { text: 'Platforms' }));
  for (const s of state.catalog.sources) {
    const tag = s.configured
      ? h('span', { class: 'tag ready', text: 'No key needed' })
      : h('span', { class: 'tag key', text: s.keys.required.length ? 'Needs key' : 'Ready' });
    const input = h('input', { type: 'checkbox', name: 'platform', value: s.id, checked: true });
    box.append(h('label', {}, input, h('span', {}, h('span', { text: s.label }), ' ', tag,
      h('small', { text: s.description }))));
  }
  box.append(h('p', { class: 'fine', text: 'Platforms that need a key are still searched. If the key is missing, the report says so and nothing is filled in.' }));
}

function selectedPlatforms() {
  return [...document.querySelectorAll('input[name="platform"]:checked')].map((i) => i.value);
}

async function submitBrief(event) {
  event.preventDefault();
  const niche = $('#niche').value.trim();
  const err = $('#form-error');
  err.textContent = '';
  if (niche.length < 2) { err.textContent = 'Enter a niche of at least 2 characters.'; $('#niche').focus(); return; }
  const platforms = selectedPlatforms();
  if (!platforms.length) { err.textContent = 'Select at least one platform.'; return; }
  const days = Number(document.querySelector('input[name="days"]:checked').value);
  const run = $('#run');
  run.disabled = true;
  run.textContent = 'Researching…';
  setStatus(`Searching ${platforms.length} platform${platforms.length === 1 ? '' : 's'} for “${niche}”. This takes a few seconds.`);
  try {
    const { report } = await api('/api/research', {
      method: 'POST',
      body: JSON.stringify({ niche, days, platforms, ai: $('#ai').checked }),
    });
    setStatus(`Saved to the library. ${report.summary.recentItemCount} items found.`);
    showReport(report);
    await loadLibrary();
    history.replaceState(null, '', `#report=${report.id}`);
  } catch (e) {
    err.textContent = e.message;
    setStatus('');
  } finally {
    run.disabled = false;
    run.textContent = 'Run research';
  }
}

// ---------- library ----------
async function loadLibrary() {
  const { reports } = await api('/api/reports');
  state.library = reports;
  const list = $('#library-list');
  list.replaceChildren();
  $('#library-empty').hidden = reports.length > 0;
  for (const r of reports) {
    const open = h('button', { class: 'link', type: 'button', text: 'Open', onclick: () => openReport(r.id) });
    const del = h('button', { class: 'danger', type: 'button', text: 'Delete', onclick: () => deleteReport(r) });
    const ok = r.sources.filter((s) => s.status === 'ok').length;
    list.append(h('li', {},
      h('span', { class: 'name', text: r.niche }),
      h('span', { class: 'actions' }, open, ' ', del),
      h('span', { class: 'sub', text: `${r.days} days · ${fmtDate(Date.parse(r.createdAt))} · ${plural(r.itemCount, 'item')} · ${ok} of ${r.sources.length} platforms searched${r.topTopic ? ` · top: ${r.topTopic}` : ''}` }),
    ));
  }
}

async function openReport(id) {
  try {
    const { report } = await api(`/api/reports/${encodeURIComponent(id)}`);
    showReport(report);
    history.replaceState(null, '', `#report=${report.id}`);
    setStatus('');
  } catch (e) {
    $('#form-error').textContent = e.message;
  }
}

async function deleteReport(r) {
  if (!confirm(`Delete the saved research for “${r.niche}”?`)) return;
  await api(`/api/reports/${encodeURIComponent(r.id)}`, { method: 'DELETE' });
  if (state.report?.id === r.id) {
    state.report = null;
    $('#report').hidden = true;
    $('#empty').hidden = false;
    history.replaceState(null, '', '#');
  }
  await loadLibrary();
}

// ---------- report ----------
function showReport(report) {
  state.report = report;
  state.filter = new Set();
  $('#empty').hidden = true;
  $('#report').hidden = false;
  renderHeader(report);
  renderSources(report);
  renderFilters(report);
  renderAll();
}

function visibleItems(report) {
  return report.items.filter((i) => state.filter.size === 0 || state.filter.has(i.platform));
}

function renderAll() {
  const r = state.report;
  renderTopics(r);
  renderTimeline(r);
  renderPlatformTable(r);
  renderFormats(r);
  renderQuestions(r);
  renderEmerging(r);
  renderIdeas(r);
  renderItems(r);
  renderMethod(r);
  renderNotices(r);
  animateBars();
}

// Bars start at width 0 in the DOM and grow to data-width after layout: the one motion on the page.
function animateBars() {
  requestAnimationFrame(() => {
    document.querySelectorAll('[data-width]').forEach((el) => { el.style.width = el.dataset.width; });
  });
}

function renderHeader(r) {
  $('#r-window').textContent = `${r.summary.windowLabel} · last ${r.days} days · created ${fmtDate(Date.parse(r.createdAt))}`;
  $('#r-title').textContent = r.niche;
  const top = r.topics[0];
  const summary = top
    ? `${plural(r.summary.recentItemCount, 'item')} from ${r.summary.sourcesReturning} platform${r.summary.sourcesReturning === 1 ? '' : 's'}. The strongest recurring topic is “${top.term}” at a score of ${top.score}, with ${plural(top.recentCount, 'mention')}.`
    : `${plural(r.summary.recentItemCount, 'item')} found. No topic appeared in at least two items, so no ranking is shown.`;
  $('#r-summary').textContent = summary;
  $('#x-json').href = `/api/reports/${r.id}/export.json`;
  $('#x-csv').href = `/api/reports/${r.id}/export.csv`;
  $('#x-md').href = `/api/reports/${r.id}/export.md`;
}

function renderSources(r) {
  const rows = r.platformStats.map((s) => h('tr', {},
    h('td', {}, h('span', { class: 'swatch', style: `background:${COLORS[s.id]}` }), ' ', s.label),
    h('td', {}, statusPill(s.status), s.reason || s.note ? h('div', { class: 'reason', text: s.reason || s.note }) : null),
    h('td', { class: 'num', text: fmtNum(s.recentCount) }),
    h('td', { class: 'num' }, s.priorCount == null ? h('span', { class: 'na', text: 'no baseline' }) : fmtNum(s.priorCount) + (s.priorCapped ? ' (sample)' : '')),
    h('td', { class: 'num' }, s.growthPct == null ? h('span', { class: 'na', text: 'n/a' }) : pct(s.growthPct)),
    h('td', {}, s.metricsAvailable?.length ? s.metricsAvailable.map((m) => METRIC_NAMES[m]).join(', ') : h('span', { class: 'na', text: 'none' })),
  ));
  $('#sources').replaceChildren(h('table', {},
    h('thead', {}, h('tr', {},
      h('th', { text: 'Platform' }), h('th', { text: 'Status' }),
      h('th', { class: 'num', text: 'Items' }), h('th', { class: 'num', text: 'Prior period' }),
      h('th', { class: 'num', text: 'Change' }), h('th', { text: 'Metrics returned' }))),
    h('tbody', {}, rows)));
}

function renderFilters(r) {
  const box = $('#filters');
  box.replaceChildren();
  for (const s of r.platformStats) {
    const count = r.items.filter((i) => i.platform === s.id).length;
    const pressed = state.filter.has(s.id);
    const chip = h('button', {
      class: 'chip', type: 'button', 'aria-pressed': String(pressed), disabled: count === 0,
      onclick: () => {
        if (state.filter.has(s.id)) state.filter.delete(s.id); else state.filter.add(s.id);
        renderFilters(r);
        renderAll();
      },
    }, h('span', { class: 'swatch', style: `background:${COLORS[s.id]}` }), `${s.label} (${count})`);
    box.append(chip);
  }
  box.append(h('button', {
    class: 'chip', type: 'button', 'aria-pressed': String(state.filter.size === 0),
    onclick: () => { state.filter = new Set(); renderFilters(r); renderAll(); },
  }, 'All platforms'));
}

function renderTopics(r) {
  const box = $('#topics');
  box.replaceChildren();
  if (!r.topics.length) {
    box.append(h('p', { class: 'fine', text: 'No recurring topics. A topic needs at least two items that share a term in the window.' }));
    return;
  }
  r.topics.forEach((t, idx) => {
    const evidence = t.evidence.filter((e) => state.filter.size === 0 || state.filter.has(e.platform));
    const comps = Object.entries(t.components).map(([key, c]) => {
      if (!c.used) return h('li', {}, h('span', { text: c.label }), h('span', { class: 'na', text: '—' }), h('span', { class: 'detail unused', text: c.detail }));
      return h('li', {},
        h('span', { text: c.label }),
        h('span', { text: String(c.value), style: 'font-variant-numeric:tabular-nums' }),
        h('span', { class: 'bar', role: 'img', 'aria-label': `${c.label} ${c.value} out of 100` }, h('span', { 'data-width': `${c.value}%`, style: 'width:0' })),
        h('span', { class: 'detail', text: `${c.detail}. Weight ${Math.round(c.weight * 100)}%.` }));
    });
    const evidenceList = evidence.length
      ? h('ul', {}, evidence.map((e) => h('li', {},
          h('a', { href: e.url, target: '_blank', rel: 'noopener noreferrer', text: e.title || '(untitled)' }),
          h('span', { class: 'meta-line', text: `${LABELS[e.platform] || e.platform} · ${fmtDate(e.publishedAt)}${metricsLine(e.metrics)}` }))))
      : h('p', { class: 'fine', text: 'No evidence for the selected platforms.' });

    box.append(h('article', { class: 'topic' },
      h('span', { class: 'rank', text: String(idx + 1), 'aria-label': `Rank ${idx + 1}` }),
      h('div', {},
        h('h4', { text: t.term }),
        h('p', { class: 'kind', text: `${t.kind === 'phrase' ? 'Two-word phrase' : 'Single word'} · ${t.platforms.map((p) => LABELS[p] || p).join(', ')}` }),
        h('div', { class: 'topic-stats' },
          h('span', {}, 'Recent ', h('b', { text: fmtNum(t.recentCount) })),
          h('span', {}, 'Prior ', h('b', { text: t.priorCount == null ? 'no baseline' : fmtNum(t.priorCount) })),
          h('span', {}, 'Growth ', h('b', { text: pct(t.growthPct) })),
          h('span', {}, 'Confidence ', h('b', { text: t.confidence }))),
        h('ul', { class: 'components' }, comps),
        h('details', { class: 'evidence' }, h('summary', { text: `Evidence (${evidence.length} shown)` }), evidenceList)),
      h('div', { class: 'score' },
        h('div', { class: 'value', text: String(t.score), 'aria-label': `Score ${t.score} out of 100` }),
        h('div', { class: 'label', text: 'score out of 100' }),
        h('div', { class: 'meter', role: 'presentation' }, h('span', { 'data-width': `${t.score}%`, style: 'width:0' })),
        h('div', { class: 'label', text: `${Math.round(t.coverage * 100)}% of weight has data` }))));
  });
}

function metricsLine(m) {
  if (!m) return '';
  const parts = METRICS.filter((k) => m[k] != null).map((k) => `${fmtNum(m[k])} ${METRIC_NAMES[k].toLowerCase()}`);
  return parts.length ? ` · ${parts.join(', ')}` : ' · no engagement metrics from this platform';
}

function renderTimeline(r) {
  const box = $('#timeline');
  box.replaceChildren();
  const active = (p) => state.filter.size === 0 || state.filter.has(p);
  const platforms = [...new Set(r.items.map((i) => i.platform))];
  const days = r.timeline.map((d) => ({ day: d.day, counts: Object.fromEntries(Object.entries(d.counts).filter(([p]) => active(p))) }));
  const totals = days.map((d) => Object.values(d.counts).reduce((a, b) => a + b, 0));
  const max = Math.max(1, ...totals);
  const W = 760, H = 220, pad = { l: 34, r: 8, t: 10, b: 26 };
  const bw = (W - pad.l - pad.r) / days.length;
  const plot = H - pad.t - pad.b;
  const root = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Items per day for the last ${r.days} days, stacked by platform` });
  root.append(svg('line', { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b, stroke: '#17212b', 'stroke-width': 1 }));
  for (const tick of [0, Math.round(max / 2), max]) {
    const y = H - pad.b - (tick / max) * plot;
    root.append(svg('text', { x: pad.l - 6, y: y + 4, 'text-anchor': 'end' }, document.createTextNode(String(tick))));
    root.append(svg('line', { x1: pad.l, x2: W - pad.r, y1: y, y2: y, stroke: '#d4dbd9', 'stroke-width': 1 }));
  }
  days.forEach((d, i) => {
    let y = H - pad.b;
    for (const p of Object.keys(COLORS)) {
      const c = d.counts[p];
      if (!c) continue;
      const hgt = (c / max) * plot;
      y -= hgt;
      root.append(svg('rect', { x: pad.l + i * bw + 2, y, width: Math.max(1, bw - 4), height: hgt, fill: COLORS[p] },
        svg('title', {}, document.createTextNode(`${d.day} · ${LABELS[p]}: ${c}`))));
    }
    if (i % Math.ceil(days.length / 6) === 0 || i === days.length - 1) {
      root.append(svg('text', { x: pad.l + i * bw + bw / 2, y: H - 8, 'text-anchor': 'middle' }, document.createTextNode(d.day.slice(5))));
    }
  });
  box.append(root);
  const legend = h('div', { class: 'legend' }, platforms.map((p) => h('span', {}, h('span', { class: 'swatch', style: `background:${COLORS[p]}` }), ' ', LABELS[p] || p)));
  box.append(legend);
  if (!totals.some((t) => t > 0)) box.append(h('p', { class: 'fine', text: 'No dated items in this window for the selected platforms.' }));
}

function renderPlatformTable(r) {
  const rows = r.platformStats.map((s) => h('tr', {},
    h('td', { text: s.label }),
    h('td', { class: 'num', text: fmtNum(s.recentCount) }),
    h('td', { class: 'num', text: s.medianLikes == null ? '—' : fmtNum(s.medianLikes) }),
    h('td', { class: 'num', text: s.medianComments == null ? '—' : fmtNum(s.medianComments) }),
    h('td', { class: 'num', text: s.medianViews == null ? '—' : fmtNum(s.medianViews) }),
    h('td', { class: 'num', text: s.rawEngagementPrior == null || s.rawEngagementRecent == null ? '—' : pct(s.rawEngagementPrior ? Math.round((100 * (s.rawEngagementRecent - s.rawEngagementPrior)) / s.rawEngagementPrior) : null) }),
  ));
  $('#platform-table').replaceChildren(h('table', {},
    h('thead', {}, h('tr', {},
      h('th', { text: 'Platform' }), h('th', { class: 'num', text: 'Items' }),
      h('th', { class: 'num', text: 'Median likes' }), h('th', { class: 'num', text: 'Median comments' }),
      h('th', { class: 'num', text: 'Median views' }), h('th', { class: 'num', text: 'Engagement change' }))),
    h('tbody', {}, rows)));
  $('#platform-table').append(h('p', { class: 'fine', text: 'Medians use only the items where that metric is available. Engagement change compares likes, comments and shares with the prior period, where the platform supports it.' }));
}

function renderFormats(r) {
  const box = $('#formats');
  box.replaceChildren();
  if (!r.formats.length) { box.append(h('p', { class: 'fine', text: 'No items to classify.' })); return; }
  const max = Math.max(...r.formats.map((f) => f.count));
  for (const f of r.formats) {
    box.append(h('div', { class: 'format-row' },
      h('span', { text: f.label }),
      h('span', { class: 'bar', role: 'img', 'aria-label': `${f.count} items` }, h('span', { 'data-width': `${(100 * f.count) / max}%`, style: 'width:0' })),
      h('span', { class: 'n', text: `${f.count} · ${f.avgEngagement == null ? 'no engagement' : `eng ${f.avgEngagement.toFixed(2)}`}` })));
  }
  box.append(h('p', { class: 'fine', text: 'Format is set by title rules (question, how-to, listicle, launch, opinion) or by platform type. Engagement is the average engagement index, 0 to 1.' }));
}

function renderQuestions(r) {
  const list = $('#questions');
  list.replaceChildren();
  const visible = r.questions.filter((q) => state.filter.size === 0 || state.filter.has(q.platform));
  if (!visible.length) { list.append(h('li', { class: 'fine', text: 'No questions in this window for the selected platforms.' })); return; }
  for (const q of visible) {
    list.append(h('li', {},
      h('a', { href: q.sourceUrl, target: '_blank', rel: 'noopener noreferrer', text: q.title }),
      h('span', { class: 'meta-line', text: `${LABELS[q.platform] || q.platform} · ${fmtDate(q.publishedAt)}${metricsLine(q.metrics)}` })));
  }
}

function renderEmerging(r) {
  const list = $('#emerging');
  list.replaceChildren();
  if (!r.emerging.length) { list.append(h('li', { class: 'fine', text: 'Nothing crossed the emerging thresholds in this window.' })); return; }
  for (const e of r.emerging) {
    if (e.kind === 'rising-item') {
      list.append(h('li', {}, h('a', { href: e.url, target: '_blank', rel: 'noopener noreferrer', text: e.text }),
        h('span', { class: 'meta-line', text: `Rising item · ${LABELS[e.platform] || e.platform} · ${fmtDate(e.publishedAt)}` })));
    } else {
      list.append(h('li', {}, h('strong', { text: e.topic }), ' ', e.text));
    }
  }
}

function renderIdeas(r) {
  const box = $('#ideas');
  box.replaceChildren();
  box.append(h('p', { class: 'ideas-note', text: 'Template ideas use no AI. Every number and source in them comes from this report.' }));
  if (!r.ideas.length) { box.append(h('p', { class: 'fine', text: 'Ideas appear once a recurring topic is found.' })); return; }
  if (r.ai?.status === 'ok') {
    box.append(h('div', { class: 'ai-block' },
      h('h4', { text: `AI-refined hooks (${r.ai.model})` }),
      h('ul', {}, r.ai.hooks.map((x) => h('li', { text: x }))),
      h('p', { class: 'fine', text: 'AI wrote these from the figures above. Check any claim before publishing.' })));
  } else if (r.ai && r.ai.status !== 'off') {
    box.append(h('p', { class: 'fine', text: r.ai.reason }));
  }
  for (const idea of r.ideas) {
    box.append(h('article', { class: 'idea' },
      h('h4', { text: idea.topic }),
      h('p', { class: 'basis', text: idea.basis }),
      h('div', { class: 'idea-grid' },
        h('div', {}, h('h5', { text: 'Hooks' }), h('ul', {}, idea.hooks.map((x) => h('li', { text: x })))),
        h('div', {}, h('h5', { text: 'Carousel outline' }), h('ol', {}, idea.carousel.map((c) => h('li', { text: c.text })))),
        h('div', {}, h('h5', { text: 'Video beats' }), h('dl', {}, idea.video.flatMap((v) => [h('dt', { text: `${v.seconds} s` }), h('dd', { text: v.beat })])))),
      idea.sources.length
        ? h('p', { class: 'fine' }, 'Sources: ', idea.sources.map((s, i) => [i ? ' · ' : '', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer', text: s.title || s.url })]).flat())
        : null));
  }
}

function renderItems(r) {
  const items = visibleItems(r);
  const head = h('tr', {},
    h('th', { text: 'Published' }), h('th', { text: 'Platform' }), h('th', { text: 'Title and source' }),
    h('th', { text: 'Format' }), h('th', { class: 'num', text: 'Eng. index' }),
    ...METRICS.map((m) => h('th', { class: 'num', text: METRIC_NAMES[m] })));
  const rows = items.map((it) => h('tr', {},
    h('td', { text: fmtDate(it.publishedAt) }),
    h('td', { text: LABELS[it.platform] || it.platform }),
    h('td', { class: 'title' },
      h('a', { href: it.url, target: '_blank', rel: 'noopener noreferrer', text: it.title || '(untitled)' }),
      it.sourceUrl && it.sourceUrl !== it.url ? h('a', { class: 'src', href: it.sourceUrl, target: '_blank', rel: 'noopener noreferrer', text: 'discussion' }) : null),
    h('td', { text: it.format }),
    h('td', { class: 'num', text: it.engagementIndex == null ? '—' : it.engagementIndex.toFixed(2) }),
    ...METRICS.map((m) => it.metrics?.[m] == null
      ? h('td', { class: 'num na', title: 'Not provided by this platform', 'aria-label': 'not provided', text: '—' })
      : h('td', { class: 'num', text: fmtNum(it.metrics[m]) }))));
  $('#items').replaceChildren(items.length
    ? h('table', {}, h('thead', {}, head), h('tbody', {}, rows))
    : h('p', { class: 'fine', text: 'No items for the selected platforms.' }));
}

function renderMethod(r) {
  const dl = $('#method');
  dl.replaceChildren(...r.methodology.flatMap((m) => [h('dt', { text: m.name }), h('dd', { text: m.text })]));
}

function renderNotices(r) {
  const ul = $('#notices');
  ul.replaceChildren(...(r.notices.length ? r.notices : ['No problems reported.']).map((n) => h('li', { text: n })));
}

// ---------- boot ----------
async function boot() {
  $('#brief-form').addEventListener('submit', submitBrief);
  try {
    state.catalog = await api('/api/sources');
    renderPlatforms();
    await loadLibrary();
    const m = location.hash.match(/report=([a-z0-9-]+)/);
    if (m) await openReport(m[1]);
  } catch (e) {
    setStatus(`Could not reach the research server: ${e.message}`);
  }
}

boot();
