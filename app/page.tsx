'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Search, ShieldCheck, Sparkles, BookOpen } from 'lucide-react';
import ProductCard, { ProductNote } from '../components/ProductCard';
import { categories, categoryByName, guides, categoryBySlug } from '../lib/site';
import { useProducts } from '../lib/live';

const filterNames = ['All', ...categories.map(c => c.name)];

export default function HomePage() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const { products, live } = useProducts();
  const filtered = useMemo(
    () =>
      products.filter(
        p =>
          (category === 'All' || p.category === category) &&
          `${p.name} ${p.summary} ${p.category} ${p.audience ?? ''}`.toLowerCase().includes(query.toLowerCase().trim()),
      ),
    [category, query, products],
  );
  const selected = categoryByName(category);

  return (
    <>
      <section className="shophero">
        <div className="eyebrow"><Sparkles size={15} /> Smart picks. Better decisions.</div>
        <h1>Useful finds. <em>Smarter shopping.</em></h1>
        <p>Handpicked gadgets, home essentials and work-from-home finds for India, with honest tips on what to check before you buy.</p>
        <form
          className="herosearch"
          role="search"
          onSubmit={e => {
            e.preventDefault();
            document.getElementById('latest')?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          <Search size={18} />
          <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search: hub, lamp, storage..." aria-label="Search products" />
          <a href="#latest">Search</a>
        </form>
        <div className="herochips">
          {categories.map(c => (
            <Link key={c.slug} href={`/category/${c.slug}`}>{c.name}</Link>
          ))}
          <Link href="/guides">Buying guides</Link>
          <a href="https://t.me/puchoparakh" target="_blank" rel="noopener">Join on Telegram</a>
        </div>
        <div className="trust"><ShieldCheck size={15} /> Independent picks · <Link href="/affiliate-disclosure.html">Affiliate disclosure</Link></div>
      </section>

      <section className="section" id="latest">
        <div className="sectionhead">
          <div>
            <div className="eyebrow">Editor&apos;s shortlist</div>
            <h2>Explore useful finds</h2>
            <p>{query ? `Results for "${query}"` : 'Practical picks across tech, home and work-from-home.'}</p>
          </div>
          {selected && (
            <Link className="seeall" href={`/category/${selected.slug}`}>All {selected.name} <ArrowUpRight size={15} /></Link>
          )}
        </div>
        <div className="filters" role="tablist" aria-label="Product categories">
          {filterNames.map(c => (
            <button key={c} role="tab" aria-selected={category === c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
        <div className="productgrid">{filtered.map((p, i) => <ProductCard key={p.id} p={p} index={i} live={live} />)}</div>
        {filtered.length === 0 && <div className="empty">No products match that search. Try another word, or pick a category above.</div>}
        <ProductNote live={live} />
      </section>

      <section className="section soft" id="guides">
        <div className="sectionhead">
          <div>
            <div className="eyebrow"><BookOpen size={14} /> Buying guides</div>
            <h2>Read before you buy</h2>
            <p>What to check so the product suits your needs, your space and your devices.</p>
          </div>
          <Link className="seeall" href="/guides">All guides <ArrowUpRight size={15} /></Link>
        </div>
        <div className="guidelist">
          {guides.map(g => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="guidecard">
              <span className="guidetag">{categoryBySlug(g.category)?.name}</span>
              <b>{g.title}</b>
              <p>{g.summary}</p>
              <small>Read the guide <ArrowUpRight size={14} /></small>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" id="categories">
        <div className="eyebrow">Shop by category</div>
        <h2>Where do you want to start?</h2>
        <div className="categorygrid">
          {categories.map((c, i) => (
            <Link key={c.slug} href={`/category/${c.slug}`} className={`categorycard visual${i % 4}`}>
              <b>{c.name}</b>
              <span>{c.tagline}</span>
              <small>Explore <ArrowUpRight size={14} /></small>
            </Link>
          ))}
        </div>
      </section>

      <section className="about section" id="about">
        <div className="eyebrow">About Parakh</div>
        <h2>Shopping content with a little more thought.</h2>
        <p>We pick products for real everyday needs and explain who they suit, what to compare and what to check before you order. <Link href="/about">How we choose products</Link>.</p>
        <div className="disclosure">
          <ShieldCheck />
          <div>
            <b>Affiliate disclosure</b>
            <p>As an Amazon Associate I earn from qualifying purchases. Some links on this website are affiliate links. If you buy through them, we may earn a commission at no extra cost to you. Recommendations are editorial and do not guarantee product performance, price or availability.</p>
          </div>
        </div>
      </section>
    </>
  );
}
