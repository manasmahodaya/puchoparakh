import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { categoryBySlug, guides } from '../../lib/site';

export const metadata: Metadata = {
  title: 'Buying guides',
  description: 'What to check before you buy: practical buying guides for tech, home and work-from-home products in India.',
  alternates: { canonical: '/guides' },
};

export default function GuidesPage() {
  return (
    <>
      <section className="pagehero">
        <div className="crumbs"><Link href="/">Home</Link> / Buying guides</div>
        <h1>Buying guides</h1>
        <p>Short, practical guides on what to check before you spend, so the product suits your needs, your space and your devices.</p>
      </section>
      <section className="section narrowtop">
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
    </>
  );
}
