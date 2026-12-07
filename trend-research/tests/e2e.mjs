// Browser test with the pre-installed Playwright. It boots the real server (live GitHub search,
// other platforms reported as unavailable when the network blocks them), runs a research pass through the
// UI, and checks the rendered report. Run with: npm run e2e
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createApp } from '../src/server.js';
import { createStore } from '../src/store.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SHOTS = process.env.SHOT_DIR || os.tmpdir();
const dataDir = await mkdtemp(path.join(os.tmpdir(), 'trend-e2e-'));
const app = createApp({ store: createStore(dataDir) });
await new Promise((r) => app.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${app.address().port}`;

const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}`); };

let browser;
try {
  browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 });
  const consoleErrors = [];
  page.on('pageerror', (e) => consoleErrors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('input[name="platform"]');
  check(await page.locator('input[name="platform"]').count() === 8, 'eight platforms listed in the brief');
  check(await page.locator('text=Needs key').count() >= 1, 'platforms needing keys are labelled');

  await page.fill('#niche', 'vector database');
  await page.check('input[name="days"][value="7"]');
  await page.click('#run');
  await page.waitForSelector('#report:not([hidden])', { timeout: 90_000 });

  const title = await page.textContent('#r-title');
  check(title === 'vector database', 'report headline shows the niche');
  const sourcesText = await page.textContent('#sources');
  check(/GitHub/.test(sourcesText), 'GitHub appears in the sources table');
  check(/Unavailable|Needs key|Searched/.test(sourcesText), 'each source shows a status');
  const topicCount = await page.locator('.topic').count();
  check(topicCount >= 1, `at least one ranked topic card (found ${topicCount})`);
  if (topicCount) {
    const score = await page.locator('.topic .score .value').first().textContent();
    check(Number(score) >= 0 && Number(score) <= 100, `top score is within 0 to 100 (${score})`);
    const rawHtml = await page.locator('.topic h4').first().innerHTML();
    check(!rawHtml.includes('<script'), 'topic titles are rendered as text');
  }
  const noDash = await page.locator('td.na[title="Not provided by this platform"]').count();
  check(noDash >= 1 || (await page.locator('#items tbody tr').count()) === 0, 'unavailable metrics are marked, not zero');

  const libraryItems = await page.locator('#library-list li').count();
  check(libraryItems === 1, 'run is saved to the library');

  // Filters: switching to a single platform must not break the page
  await page.locator('#filters button', { hasText: 'GitHub' }).click();
  await page.waitForTimeout(150);
  check(await page.locator('#report:not([hidden])').count() === 1, 'platform filter keeps the report visible');

  // Export
  const csv = await page.request.get(await page.getAttribute('#x-csv', 'href') ? `${base}${await page.getAttribute('#x-csv', 'href')}` : base);
  check(csv.status() === 200 && /^platform,kind,title/.test(await csv.text()), 'CSV export downloads with the item header');

  await page.locator('#report').screenshot({ path: path.join(SHOTS, 'report-section.png') });
  await page.screenshot({ path: path.join(SHOTS, 'dashboard-desktop.png'), fullPage: false });

  // Mobile layout
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await phone.goto(base, { waitUntil: 'networkidle' });
  await phone.waitForSelector('#library-list li');
  await phone.screenshot({ path: path.join(SHOTS, 'dashboard-mobile.png') });
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, 'no horizontal overflow on a 390 px screen');

  check(consoleErrors.length === 0, `no console errors (${consoleErrors.join(' | ').slice(0, 200)})`);
} catch (err) {
  failures.push(err.message);
  console.error('ERROR', err);
} finally {
  if (browser) await browser.close();
  await new Promise((r) => app.close(r));
  await rm(dataDir, { recursive: true, force: true });
}

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll browser checks passed.');
