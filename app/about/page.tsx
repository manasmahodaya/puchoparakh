import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';

export const metadata: Metadata = {
  title: 'About us',
  description: 'How Parakh chooses products and writes buying guides.',
  alternates: { canonical: '/about' },
};

const steps = [
  { t: 'We start with a need', d: 'Every recommendation begins with a real problem: a cluttered desk, a laptop with too few ports, a pantry that is hard to organise.' },
  { t: 'We check the facts', d: 'Product names, specifications and links are checked by hand against the product page before anything is published.' },
  { t: 'We say who it suits (and who should skip it)', d: 'A good product for one person can be the wrong one for another. We explain who a product fits and what to check first.' },
  { t: 'We do not invent deals', d: 'We do not publish made-up discounts, fake urgency, ratings or testimonials. Prices change, so we link you to check the current price.' },
  { t: 'We keep content up to date', d: 'Recommendations are re-checked over time and removed when a product is no longer a good choice or no longer available.' },
];

export default function AboutPage() {
  return (
    <>
      <section className="pagehero">
        <div className="crumbs"><Link href="/">Home</Link> / About</div>
        <h1>About Parakh</h1>
        <p>Parakh means to judge the quality of something before you trust it. That is what we do: product discovery and buying guides for everyday life in India, written to help you buy the right thing the first time.</p>
      </section>
      <section className="section narrowtop about">
        <div className="eyebrow">HOW WE CHOOSE</div>
        <h2>Our editorial approach</h2>
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={s.t}><span>{String(i + 1).padStart(2, '0')}</span><div><b>{s.t}</b><p>{s.d}</p></div></li>
          ))}
        </ol>
        <div className="disclosure">
          <ShieldCheck />
          <div>
            <b>How we earn money</b>
            <p>As an Amazon Associate I earn from qualifying purchases. When you buy through some links on this site we may earn a commission, at no extra cost to you. This does not change which products we recommend. Read the full <a href="/affiliate-disclosure.html">affiliate disclosure</a>.</p>
            <p>Have a question about a product? Ask our Telegram bot, <a href="https://t.me/PuchoParakhBot" target="_blank" rel="noopener">@PuchoParakhBot</a>.</p>
          </div>
        </div>
      </section>
    </>
  );
}
