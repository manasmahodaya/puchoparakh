// Checks the rule the whole site depends on: only approved, complete products
// are published. Runs the real script on a local CSV, with no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(root, 'scripts', 'sheet-to-json.mjs');

function convert(csv) {
  const dir = mkdtempSync(join(tmpdir(), 'parakh-'));
  const input = join(dir, 'products.csv');
  const output = join(dir, 'products.json');
  writeFileSync(input, csv);
  const log = execFileSync(process.execPath, [script, input], {
    env: { ...process.env, PRODUCTS_JSON_OUT: output, PRODUCTS_CSV_URL: '' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return { products: JSON.parse(readFileSync(output, 'utf8')), log };
}

const HEAD = 'product_id,product_name,category,brand,special_link,key_specs_verified,intended_buyer,editorial_angle,last_verified_at,approval_status,disclosure_included';

test('publishes only approved rows', () => {
  const { products } = convert([
    HEAD,
    'SSI-001,USB-C Hub,Tech & Gadgets,Acme,https://amzn.to/x,"4K HDMI, 100W",Hybrid workers,Adds ports,2026-12-01,approved,Yes',
    'SSI-002,Desk Lamp,Work From Home,,,,Students,Good light,,research,No',
    'SSI-003,Chopper,Home & Kitchen,,,,Cooks,Fast chopping,,rejected,No',
  ].join('\n'));
  assert.deepEqual(products.map(p => p.id), ['SSI-001']);
  assert.equal(products[0].specs, '4K HDMI, 100W', 'quoted commas stay in one field');
  assert.equal(products[0].lastVerified, '2026-12-01');
});

test('approval status is matched case-insensitively', () => {
  const { products } = convert([HEAD, 'SSI-004,Hub,Tech & Gadgets,,,,,Angle,,Approved,Yes'].join('\n'));
  assert.equal(products.length, 1);
});

test('skips approved rows missing a name, category or editorial angle', () => {
  const { products, log } = convert([
    HEAD,
    'SSI-005,,Tech & Gadgets,,,,,Angle,,approved,Yes',
    'SSI-006,Lamp,,,,,,Angle,,approved,Yes',
    'SSI-007,Lamp,Work From Home,,,,,,,approved,Yes',
  ].join('\n'));
  assert.equal(products.length, 0);
  assert.match(log, /Wrote 0 approved/);
});

test('the placeholder rows shipped in the repo never publish', () => {
  const { products } = convert(readFileSync(join(root, 'database', 'products.csv'), 'utf8'));
  assert.equal(products.length, 0);
});
