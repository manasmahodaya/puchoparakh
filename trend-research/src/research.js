// Orchestrates one research run: collects the recent window and (where supported) the prior window
// from every selected source in parallel, then hands the results to the pure analysis step.
import { SOURCES } from './sources/index.js';
import { errorStatus } from './http.js';
import { analyze } from './analysis/analyze.js';
import { buildWindows, inWindow } from './util.js';
import { newReportId } from './store.js';
import { refineIdeas } from './ai.js';

export const ITEM_LIMIT = 50;

const isCapped = (items, total, flag) => Boolean(flag) || (total != null ? total > items.length : items.length >= ITEM_LIMIT);

async function collect(source, { niche, days, win, env }) {
  const out = {
    id: source.id, label: source.label, status: 'ok', reason: null, note: null,
    items: [], total: null, capped: false, prior: null, priorCapped: false, priorError: null,
  };
  try {
    const r = await source.fetchWindow({ query: niche, from: win.from, to: win.to, days, limit: ITEM_LIMIT, env });
    const dated = (r.items || []).filter((i) => i.publishedAt != null && !Number.isNaN(i.publishedAt));
    out.items = dated.filter((i) => inWindow(i.publishedAt, win.from, win.to));
    out.total = r.total ?? null;
    out.capped = isCapped(out.items, out.total, r.capped);
    out.note = r.note || null;
  } catch (err) {
    out.status = errorStatus(err);
    out.reason = err.message;
    return out;
  }
  if (source.supportsPriorWindow) {
    try {
      const p = await source.fetchWindow({ query: niche, from: win.priorFrom, to: win.priorTo, days, limit: ITEM_LIMIT, env });
      const items = (p.items || []).filter((i) => inWindow(i.publishedAt, win.priorFrom, win.priorTo));
      out.prior = { items, total: p.total ?? null };
      out.priorCapped = isCapped(items, p.total ?? null, p.capped);
    } catch (err) {
      out.priorError = err.message;
    }
  }
  return out;
}

export async function runResearch({ niche, days, platforms, ai = false }, deps = {}) {
  const {
    sources = SOURCES,
    env = process.env,
    now = Date.now(),
    aiRefiner = refineIdeas,
  } = deps;
  const win = buildWindows(days, now);
  const selected = sources.filter((s) => platforms.includes(s.id));
  const collected = await Promise.all(selected.map((s) => collect(s, { niche, days, win, env })));

  const report = analyze({ niche, days, win, now, sources: collected });
  report.id = newReportId(now);
  report.createdAt = new Date(now).toISOString();
  report.niche = niche;
  report.days = days;
  report.platforms = selected.map((s) => s.id);
  report.ai = await maybeRefine({ ai, env, report, aiRefiner, niche, days });
  return report;
}

async function maybeRefine({ ai, env, report, aiRefiner, niche, days }) {
  if (!ai) return { status: 'off', reason: 'AI hooks were not requested. Template ideas above use no AI tokens.' };
  if (!env.ANTHROPIC_API_KEY) return { status: 'no_key', reason: 'Set ANTHROPIC_API_KEY to enable AI-written hooks. Template ideas are still included.' };
  if (!report.topics.length) return { status: 'skipped', reason: 'No recurring topics to refine.' };
  try {
    const topics = report.topics.slice(0, 5).map((t) => ({ topic: t.term, score: t.score, recentMentions: t.recentCount, platforms: t.platforms }));
    const titles = report.items.slice(0, 12).map((i) => i.title).filter(Boolean);
    const result = await aiRefiner({ niche, days, topics, titles }, {
      apiKey: env.ANTHROPIC_API_KEY,
      model: env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
    });
    return { status: 'ok', ...result };
  } catch (err) {
    return { status: 'error', reason: err.message };
  }
}
