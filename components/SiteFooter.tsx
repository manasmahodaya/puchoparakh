import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { categories } from '../lib/site';

export default function SiteFooter() {
  return (
    <footer>
      <Link className="brand" href="/">
        <span className="brandmark"><ShoppingBag size={19} /></span>
        <span>Smart Shopping <b>India</b></span>
      </Link>
      <div>
        {categories.map(c => (
          <Link key={c.slug} href={`/category/${c.slug}`}>{c.name}</Link>
        ))}
        <Link href="/guides">Buying guides</Link>
        <Link href="/about">About</Link>
        <a href="/affiliate-disclosure.html">Affiliate disclosure</a>
        <a href="/privacy.html">Privacy</a>
      </div>
      <small>
        As an Amazon Associate I earn from qualifying purchases. © {new Date().getFullYear()} Smart Shopping India.
        Independent product discovery platform.
      </small>
    </footer>
  );
}
