'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Search, ShieldCheck, Sparkles, ShoppingBag, Zap, Home, Laptop, BookOpen } from 'lucide-react';
import ProductCard, { ProductNote } from '../components/ProductCard';
import { categories, guides, products } from '../lib/site';

const filterNames = ['All', ...categories.map(c => c.name)];

export default function HomePage() {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () =>
      products.filter(
        p =>
          (category === 'All' || p.category === category) &&
          `${p.name} ${p.summary} ${p.category}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [category, query],
  );

  return (
    <>
      <section className="hero">
        <div className="herocopy">
          <div className="eyebrow"><Sparkles size={15} /> SMART PICKS. BETTER DECISIONS.</div>
          <h1>Useful finds.<br /><em>Smarter shopping.</em></h1>
          <p>Practical product ideas, honest buying tips and helpful discoveries for everyday life in India. No noise, just recommendations worth exploring.</p>
          <div className="heroactions">
            <a className="primary" href="#latest">Explore recommendations <ArrowUpRight size={17} /></a>
            <Link className="secondary" href="/about">How we choose</Link>
          </div>
          <div className="trust"><ShieldCheck size={16} /> Independent editorial recommendations · <Link href="/affiliate-disclosure.html">Affiliate disclosure</Link></div>
        </div>
        <div className="heroart">
          <div className="orbit orbit1"></div><div className="orbit orbit2"></div>
          <Link href="/category/work-from-home" className="hero-card card-a"><span className="cardicon"><Laptop /></span><b>Work smarter</b><small>Desk &amp; tech essentials</small></Link>
          <Link href="/category/home-kitchen" className="hero-card card-b"><span className="cardicon orange"><Home /></span><b>Live better</b><small>Useful home finds</small></Link>
          <Link href="/guides" className="hero-card card-c"><span className="cardicon green"><Zap /></span><b>Spend thoughtfully</b><small>Guides before you buy</small></Link>
          <div className="hero-center"><ShoppingBag size={62} /><span>SMART<br />FINDS</span></div>
        </div>
      </section>

      <section className="ticker"><span>THOUGHTFUL PICKS</span><i>✳</i><span>USEFUL EVERYDAY PRODUCTS</span><i>✳</i><span>BUYING GUIDES</span><i>✳</i><span>HINGLISH + ENGLISH</span></section>

      <section className="section" id="categories">
        <div className="eyebrow">SHOP BY CATEGORY</div>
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

      <section className="section" id="latest">
        <div className="sectionhead">
          <div>
            <div className="eyebrow">THE EDITOR&apos;S SHORTLIST</div>
            <h2>Explore useful finds</h2>
            <p>Ideas to help you research your next purchase.</p>
          </div>
          <div className="searchbox"><Search size={18} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search recommendations" aria-label="Search recommendations" /></div>
        </div>
        <div className="filters">
          {filterNames.map(c => (
            <button key={c} className={category === c ? 'active' : ''} onClick={() => setCategory(c)}>{c}</button>
          ))}
        </div>
        <div className="productgrid">{filtered.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}</div>
        {filtered.length === 0 && <div className="empty">No recommendations match that search. Try another term.</div>}
        <ProductNote />
      </section>

      <section className="guideband" id="guides">
        <div>
          <div className="eyebrow light">BUY WITH CONFIDENCE</div>
          <h2>Research first.<br /><em>Purchase smarter.</em></h2>
          <p>Our buying guides explain what to check before you spend: compatibility, size, material and the details product pages often skip.</p>
          <Link className="lightbtn" href="/guides">All buying guides <ArrowUpRight size={16} /></Link>
        </div>
        <div className="guidepoints">
          {guides.map((g, i) => (
            <Link key={g.slug} href={`/guides/${g.slug}`}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <b>{g.title}</b>
              <small><BookOpen size={12} /> Read the guide</small>
            </Link>
          ))}
        </div>
      </section>

      <section className="about section" id="about">
        <div className="eyebrow">ABOUT SMART SHOPPING INDIA</div>
        <h2>Shopping content with a little more thought.</h2>
        <p>We curate product ideas and educational buying content for Indian consumers. We explain who a product may suit, what specifications to compare and what to verify before placing an order. <Link href="/about">How we choose products</Link>.</p>
        <div className="disclosure">
          <ShieldCheck />
          <div>
            <b>Affiliate disclosure</b>
            <p>As an Amazon Associate I earn from qualifying purchases. Some links on this website may be affiliate links. If you purchase through them, we may earn a commission at no additional cost to you. Recommendations are editorial and do not guarantee product performance, price or availability.</p>
          </div>
        </div>
      </section>
    </>
  );
}
