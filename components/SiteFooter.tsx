import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { categories } from '../lib/site';

export default function SiteFooter() {
  return (
    <footer>
      <Link className="brand" href="/">
        <span className="brandmark"><ShoppingBag size={19} /></span>
        <span>Parakh</span>
      </Link>
      <div>
        {categories.map(c => (
          <Link key={c.slug} href={`/category/${c.slug}`}>{c.name}</Link>
        ))}
        <Link href="/guides">Buying guides</Link>
        <Link href="/about">About</Link>
        <a href="https://t.me/+bGjgfYbXOUc5ZDE1" target="_blank" rel="noopener">Join our Telegram channel</a>
        <a href="https://t.me/PuchoParakhBot" target="_blank" rel="noopener">Ask on Telegram</a>
        <a href="/affiliate-disclosure.html">Affiliate disclosure</a>
        <a href="/privacy.html">Privacy</a>
      </div>
      <small>
        As an Amazon Associate I earn from qualifying purchases. © {new Date().getFullYear()} Parakh.
        Independent product discovery platform.
      </small>
    </footer>
  );
}
