import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import ProductCard, { CategoryIconView, ProductNote } from '../../../components/ProductCard';
import { categories, categoryBySlug, guides, products } from '../../../lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return categories.map(c => ({ slug: c.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const c = categoryBySlug(params.slug);
  if (!c) return {};
  return { title: c.name, description: c.tagline, alternates: { canonical: `/category/${c.slug}` } };
}

export default function CategoryPage({ params }: { params: { slug: string } }) {
  const c = categoryBySlug(params.slug);
  if (!c) notFound();
  const items = products.filter(p => p.category === c.name);
  const related = guides.filter(g => g.category === c.slug);

  return (
    <>
      <section className="pagehero">
        <div className="crumbs"><Link href="/">Home</Link> / {c.name}</div>
        <div className="pagehero-row">
          <span className="pageicon"><CategoryIconView icon={c.icon} size={34} /></span>
          <div>
            <h1>{c.name}</h1>
            <p>{c.tagline}</p>
          </div>
        </div>
      </section>

      <section className="section narrowtop">
        <div className="twocol">
          <div>
            <div className="eyebrow">ABOUT THIS CATEGORY</div>
            <p className="lead">{c.intro}</p>
          </div>
          <div className="checkbox">
            <b>What to check before buying</b>
            <ul className="checklist">
              {c.checks.map(x => <li key={x}><CheckCircle2 size={16} /> {x}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="section narrowtop">
        <div className="eyebrow">RECOMMENDATIONS</div>
        <h2>{c.name} picks</h2>
        {items.length > 0 ? (
          <div className="productgrid">{items.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}</div>
        ) : (
          <div className="empty">New recommendations for this category are being reviewed. Check back soon.</div>
        )}
        <ProductNote />
      </section>

      {related.length > 0 && (
        <section className="section narrowtop">
          <div className="eyebrow">BUYING GUIDES</div>
          <h2>Read before you buy</h2>
          <div className="guidelist">
            {related.map(g => (
              <Link key={g.slug} href={`/guides/${g.slug}`} className="guidecard">
                <b>{g.title}</b>
                <p>{g.summary}</p>
                <small>Read the guide <ArrowUpRight size={14} /></small>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
