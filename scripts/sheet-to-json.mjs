// Converts the Products tab (exported from Google Sheets as CSV) into
// data/products.json, which the website reads at build time.
//
// Usage:
//   1. In Google Sheets: File -> Download -> Comma-separated values (Products tab)
//   2. Save it as database/products.csv (replace the old file)
//   3. Run: npm run sync-products
//
// Only rows with approval_status = "approved" are published. Rows that are
// missing a name, category or editorial angle are skipped with a warning.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = resolve(root, process.argv[2] || 'database/products.csv');
const output = resolve(root, 'data/products.json');

// Minimal RFC 4180 CSV parser: handles quoted fields, commas and newlines in quotes.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ''));
}

const [header, ...records] = parseCsv(readFileSync(input, 'utf8'));
const col = name => header.indexOf(name);
const required = ['product_id', 'product_name', 'category', 'approval_status'];
for (const name of required) {
  if (col(name) === -1) {
    console.error(`Missing column "${name}" in ${input}`);
    process.exit(1);
  }
}

const get = (r, name) => (col(name) === -1 ? '' : (r[col(name)] || '').trim());
const products = [];
for (const r of records) {
  if (get(r, 'approval_status').toLowerCase() !== 'approved') continue;
  const id = get(r, 'product_id');
  const name = get(r, 'product_name');
  const summary = get(r, 'editorial_angle');
  if (!name || !get(r, 'category') || !summary) {
    console.warn(`Skipping ${id || '(no id)'}: needs product_name, category and editorial_angle`);
    continue;
  }
  if (get(r, 'disclosure_included').toLowerCase() !== 'yes') {
    console.warn(`Note: ${id} is approved but disclosure_included is not "Yes"`);
  }
  products.push({
    id,
    name,
    category: get(r, 'category'),
    brand: get(r, 'brand'),
    summary,
    audience: get(r, 'intended_buyer'),
    specs: get(r, 'key_specs_verified'),
    link: get(r, 'special_link'),
    lastVerified: get(r, 'last_verified_at'),
  });
}

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(products, null, 2) + '\n');
console.log(`Wrote ${products.length} approved product(s) to data/products.json`);
