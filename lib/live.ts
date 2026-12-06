'use client';

import { useEffect, useState } from 'react';
import { isLive as builtLive, products as builtProducts, type Product } from './site';

// The Products tab, published from Google Sheets as CSV. The browser reads it
// on every visit, so products approved in the sheet appear without a rebuild.
export const LIVE_CSV_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQB8JFvDYb--iJt5Ud5vvOURM1U6zbsCHK8PH_dwQIg1HLA55UAJLaLGVXbysCC_hnYJId9Hl2CBBg0/pub?gid=1146049720&single=true&output=csv';

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => v.trim() !== ''));
}

export function csvToProducts(text: string): Product[] {
  const [head, ...rows] = parseCsv(text.replace(/^﻿/, ''));
  if (!head || head.indexOf('product_id') < 0) return [];
  const get = (r: string[], k: string) => (head.indexOf(k) < 0 ? '' : (r[head.indexOf(k)] || '').trim());
  return rows
    .filter(r => get(r, 'approval_status').toLowerCase() === 'approved')
    .filter(r => get(r, 'product_name') && get(r, 'category') && get(r, 'editorial_angle'))
    .map(r => ({
      id: get(r, 'product_id'),
      name: get(r, 'product_name'),
      category: get(r, 'category'),
      brand: get(r, 'brand'),
      summary: get(r, 'editorial_angle'),
      audience: get(r, 'intended_buyer'),
      specs: get(r, 'key_specs_verified'),
      link: get(r, 'special_link'),
      lastVerified: get(r, 'last_verified_at'),
    }));
}

/** Products from the last build, replaced by the live sheet once it loads. */
export function useProducts(): { products: Product[]; live: boolean } {
  const [state, setState] = useState({ products: builtProducts, live: builtLive });
  useEffect(() => {
    let cancelled = false;
    fetch(LIVE_CSV_URL, { cache: 'no-store' })
      .then(r => (r.ok ? r.text() : ''))
      .then(text => {
        const fresh = text ? csvToProducts(text) : [];
        if (!cancelled && fresh.length) setState({ products: fresh, live: true });
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  return state;
}
