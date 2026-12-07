// HTTP server: JSON API for research runs and the saved library, plus the static dashboard.
// Uses only Node built-ins so it runs without npm install.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { catalog, SOURCE_IDS } from './sources/index.js';
import { runResearch } from './research.js';
import { createStore } from './store.js';
import { toCsv, toMarkdown } from './export.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC_DIR = path.join(here, '..', 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
};

export function validateResearchInput(body) {
  const errors = [];
  const niche = typeof body?.niche === 'string' ? body.niche.trim().replace(/\s+/g, ' ') : '';
  if (niche.length < 2 || niche.length > 80) errors.push('Enter a niche of 2 to 80 characters, for example "home espresso" or "vector databases".');
  const days = Number(body?.days);
  if (![7, 14, 30].includes(days)) errors.push('Choose a period of 7, 14 or 30 days.');
  const requested = Array.isArray(body?.platforms) ? [...new Set(body.platforms.map(String))] : SOURCE_IDS;
  const unknown = requested.filter((p) => !SOURCE_IDS.includes(p));
  if (unknown.length) errors.push(`Unknown platform: ${unknown.join(', ')}.`);
  const platforms = requested.filter((p) => SOURCE_IDS.includes(p));
  if (!platforms.length) errors.push('Select at least one platform.');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { niche, days, platforms, ai: body?.ai === true } };
}

function send(res, status, payload, headers = {}) {
  const body = typeof payload === 'string' || Buffer.isBuffer(payload) ? payload : JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': typeof payload === 'string' || Buffer.isBuffer(payload) ? headers['content-type'] || 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
    ...headers,
  });
  res.end(body);
}

async function readBody(req, limit = 10_000) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('Request body too large'), { status: 413 });
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error('Request body must be JSON'), { status: 400 });
  }
}

export function createApp({ store = createStore(path.join(here, '..', 'data', 'reports')), env = process.env, research = runResearch } = {}) {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const { pathname } = url;

      if (req.method === 'GET' && pathname === '/api/health') {
        return send(res, 200, { ok: true, time: new Date().toISOString() });
      }
      if (req.method === 'GET' && pathname === '/api/sources') {
        return send(res, 200, { sources: catalog(env), defaultPlatforms: SOURCE_IDS, periods: [7, 14, 30] });
      }
      if (req.method === 'GET' && pathname === '/api/reports') {
        return send(res, 200, { reports: await store.list() });
      }
      if (req.method === 'POST' && pathname === '/api/research') {
        const parsed = validateResearchInput(await readBody(req));
        if (!parsed.ok) return send(res, 400, { error: parsed.errors.join(' '), errors: parsed.errors });
        const report = await research(parsed.value, { env });
        await store.save(report);
        return send(res, 201, { report });
      }

      const m = pathname.match(/^\/api\/reports\/([^/]+)(?:\/(export\.(json|csv|md)))?$/);
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (req.method === 'DELETE' && !m[2]) {
          const removed = await store.remove(id);
          return removed ? send(res, 204, '') : send(res, 404, { error: 'Report not found' });
        }
        if (req.method === 'GET' && !m[2]) {
          const report = await store.get(id);
          return report ? send(res, 200, { report }) : send(res, 404, { error: 'Report not found' });
        }
        if (req.method === 'GET' && m[2]) {
          const report = await store.get(id);
          if (!report) return send(res, 404, { error: 'Report not found' });
          const base = `trend-${report.niche.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${report.days}d-${id}`;
          const ext = m[3];
          const headers = { 'content-disposition': `attachment; filename="${base}.${ext}"` };
          if (ext === 'json') return send(res, 200, JSON.stringify(report, null, 2), { ...headers, 'content-type': 'application/json; charset=utf-8' });
          if (ext === 'csv') return send(res, 200, toCsv(report), { ...headers, 'content-type': 'text/csv; charset=utf-8' });
          return send(res, 200, toMarkdown(report), { ...headers, 'content-type': 'text/markdown; charset=utf-8' });
        }
      }

      if (req.method === 'GET' || req.method === 'HEAD') {
        const rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
        const file = path.join(PUBLIC_DIR, rel);
        if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Forbidden');
        try {
          const data = await readFile(file);
          return send(res, 200, data, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
        } catch {
          return send(res, 404, 'Not found');
        }
      }
      return send(res, 405, { error: 'Method not allowed' });
    } catch (err) {
      const status = err.status || 500;
      return send(res, status, { error: status === 500 ? 'Unexpected server error. Check the server log.' : err.message });
    }
  });
}

const isMain = import.meta.url === pathToFileURL(process.argv[1] || '').href;
if (isMain) {
  const port = Number(process.env.PORT || 4180);
  const host = process.env.HOST || '0.0.0.0';
  createApp().listen(port, host, () => {
    console.log(`Trend research dashboard running on http://localhost:${port}`);
  });
}
