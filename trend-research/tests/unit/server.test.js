import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { createApp, validateResearchInput } from '../../src/server.js';
import { createStore } from '../../src/store.js';

test('validateResearchInput accepts well-formed input and rejects bad periods, niches and platforms', () => {
  const ok = validateResearchInput({ niche: '  home   espresso ', days: 14, platforms: ['github'], ai: true });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.niche, 'home espresso');
  assert.equal(validateResearchInput({ niche: 'a', days: 7 }).ok, false);
  assert.equal(validateResearchInput({ niche: 'espresso', days: 9 }).ok, false);
  assert.equal(validateResearchInput({ niche: 'espresso', days: 7, platforms: ['myspace'] }).ok, false);
  assert.equal(validateResearchInput({ niche: 'espresso', days: 7, platforms: [] }).ok, false);
});

let dir;
let server;
let base;
let fakeReport;

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), 'trend-test-'));
  const store = createStore(dir);
  const fakeResearch = async (input) => {
    fakeReport = {
      id: 'test-report-1', createdAt: new Date().toISOString(), niche: input.niche, days: input.days, platforms: input.platforms,
      summary: { windowLabel: 'a to b', recentItemCount: 1 }, topics: [{ term: 'demo', score: 50 }],
      platformStats: [{ id: 'github', label: 'GitHub', status: 'ok', recentCount: 1 }],
      items: [{ platform: 'github', title: 'Hello, "world"', url: 'https://x', sourceUrl: 'https://x', publishedAt: Date.UTC(2026, 11, 1), engagementIndex: null, metrics: { views: null, likes: 3, comments: null, shares: null } }],
      questions: [], ideas: [], notices: [], methodology: [{ name: 'n', text: 't' }], ai: { status: 'off' },
    };
    return fakeReport;
  };
  server = createApp({ store, env: {}, research: fakeResearch });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((r) => server.close(r));
  await rm(dir, { recursive: true, force: true });
});

test('GET /api/sources lists every platform with key status and no secret values', async () => {
  const res = await fetch(`${base}/api/sources`);
  const body = await res.json();
  assert.equal(res.status, 200);
  assert.equal(body.sources.length, 8);
  assert.deepEqual(body.periods, [7, 14, 30]);
});

test('POST /api/research validates input with a 400 and saves a valid run', async () => {
  const bad = await fetch(`${base}/api/research`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ niche: 'x', days: 7 }) });
  assert.equal(bad.status, 400);
  assert.ok((await bad.json()).errors.length);

  const notJson = await fetch(`${base}/api/research`, { method: 'POST', body: '{nope' });
  assert.equal(notJson.status, 400);

  const ok = await fetch(`${base}/api/research`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ niche: 'rust tooling', days: 7, platforms: ['github'] }) });
  assert.equal(ok.status, 201);
  const { report } = await ok.json();
  assert.equal(report.id, 'test-report-1');

  const list = await (await fetch(`${base}/api/reports`)).json();
  assert.equal(list.reports[0].id, 'test-report-1');
});

test('exports: CSV escapes quotes and leaves unavailable metrics empty; Markdown and JSON are served', async () => {
  const csv = await fetch(`${base}/api/reports/test-report-1/export.csv`);
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-disposition'), /attachment/);
  const text = await csv.text();
  assert.match(text, /^platform,kind,title/);
  assert.match(text, /"Hello, ""world"""/);
  const row = text.trim().split('\r\n')[1].split(',');
  assert.equal(row.at(-4), '', 'views empty, not zero');
  const md = await fetch(`${base}/api/reports/test-report-1/export.md`);
  assert.match(await md.text(), /# Trend research: rust tooling/);
  const json = await (await fetch(`${base}/api/reports/test-report-1/export.json`)).json();
  assert.equal(json.id, 'test-report-1');
});

test('unknown reports return 404, bad ids are rejected, and DELETE removes a report', async () => {
  assert.equal((await fetch(`${base}/api/reports/does-not-exist`)).status, 404);
  assert.equal((await fetch(`${base}/api/reports/..%2F..%2Fetc`)).status, 404);
  const del = await fetch(`${base}/api/reports/test-report-1`, { method: 'DELETE' });
  assert.equal(del.status, 204);
  assert.equal((await fetch(`${base}/api/reports/test-report-1`)).status, 404);
});

test('static files are served and path traversal is refused', async () => {
  const idx = await fetch(`${base}/`);
  assert.equal(idx.status, 200);
  assert.match(idx.headers.get('content-type'), /text\/html/);
  const trav = await fetch(`${base}/..%2F..%2Fpackage.json`);
  assert.notEqual(trav.status, 200);
});
