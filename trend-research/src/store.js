// Saved research library: one JSON file per report under DATA_DIR/reports.
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ID_PATTERN = /^[a-z0-9-]{6,48}$/;

export function newReportId(now = Date.now()) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${now.toString(36)}-${rand}`;
}

export function createStore(dir) {
  const fileFor = (id) => path.join(dir, `${id}.json`);

  const store = {
    dir,
    async save(report) {
      if (!ID_PATTERN.test(report.id)) throw new Error('Invalid report id');
      await mkdir(dir, { recursive: true });
      await writeFile(fileFor(report.id), JSON.stringify(report, null, 2));
      return report;
    },
    async get(id) {
      if (!ID_PATTERN.test(id)) return null;
      try {
        return JSON.parse(await readFile(fileFor(id), 'utf8'));
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    async list() {
      await mkdir(dir, { recursive: true });
      const names = (await readdir(dir)).filter((n) => n.endsWith('.json'));
      const reports = await Promise.all(names.map((n) => store.get(n.slice(0, -5)).catch(() => null)));
      return reports.filter(Boolean).map(summarize).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    async remove(id) {
      if (!ID_PATTERN.test(id)) return false;
      try {
        await rm(fileFor(id));
        return true;
      } catch (err) {
        if (err.code === 'ENOENT') return false;
        throw err;
      }
    },
  };
  return store;
}

export function summarize(r) {
  return {
    id: r.id,
    createdAt: r.createdAt,
    niche: r.niche,
    days: r.days,
    windowLabel: r.summary?.windowLabel,
    platforms: r.platforms,
    itemCount: r.summary?.recentItemCount ?? 0,
    topTopic: r.summary?.topTopic ?? null,
    topScore: r.topics?.[0]?.score ?? null,
    sources: (r.platformStats || []).map((s) => ({ id: s.id, label: s.label, status: s.status })),
  };
}
