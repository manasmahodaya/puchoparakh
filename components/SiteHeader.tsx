'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Menu, ShoppingBag, X } from 'lucide-react';
import { categories } from '../lib/site';

export default function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className={`nav${open ? ' open' : ''}`}>
      <Link className="brand" href="/">
        <span className="brandmark"><ShoppingBag size={21} /></span>
        <span>Smart Shopping <b>India</b></span>
      </Link>
      <nav onClick={() => setOpen(false)}>
        {categories.map(c => (
          <Link key={c.slug} href={`/category/${c.slug}`}>{c.name}</Link>
        ))}
        <Link href="/guides">Buying guides</Link>
        <Link href="/about">About</Link>
      </nav>
      <Link className="navcta" href="/#latest">Explore finds <ArrowUpRight size={16} /></Link>
      <button className="mobilemenu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        {open ? <X /> : <Menu />}
      </button>
    </header>
  );
}
