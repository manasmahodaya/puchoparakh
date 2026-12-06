import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lightbulb } from 'lucide-react';
import ProductCard, { ProductNote } from '../../../components/ProductCard';
import { categoryBySlug, guideBySlug, guides, products } from '../../../lib/site';

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map(g => ({ slug: g.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const g = guideBySlug(params.slug);
  if (!g) return {};
  return {
    title: g.title,
    description: g.summary,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { title: g.title, description: g.summary, type: 'article' },
  };
}

export default function GuidePage({ params }: { params: { slug: string } }) {
  const g = guideBySlug(params.slug);
  if (!g) notFound();
  const cat = categoryBySlug(g.category);
  const items = cat ? products.filter(p => p.category === cat.name) : [];

  return (
    <>
      <section className="pagehero">
        <div className="crumbs">
          <Link href="/">Home</Link> / <Link href="/guides">Buying guides</Link>
          {cat && <> / <Link href={`/category/${cat.slug}`}>{cat.name}</Link></>}
        </div>
        <h1>{g.title}</h1>
        <p>{g.summary}</p>
      </section>

      <article className="section narrowtop guidebody">
        <div className="hinglish"><Lightbulb size={18} /><span><b>Quick tip:</b> {g.hinglishTip}</span></div>
        {g.sections.map(s => (
          <section key={s.heading}>
            <h2>{s.heading}</h2>
            {s.paragraphs?.map(p => <p key={p}>{p}</p>)}
            {s.bullets && <ul>{s.bullets.map(b => <li key={b}>{b}</li>)}</ul>}
          </section>
        ))}
        <p className="guidedisclaimer">
          This guide is general information to help you compare products. Always check the specifications, warranty and
          return policy on the product page before you buy.
        </p>
      </article>

      {items.length > 0 && (
        <section className="section narrowtop">
          <div className="eyebrow">RELATED PICKS</div>
          <h2>{cat?.name} recommendations</h2>
          <div className="productgrid">{items.map((p, i) => <ProductCard key={p.id} p={p} index={i} />)}</div>
          <ProductNote />
        </section>
      )}
    </>
  );
}
