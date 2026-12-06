import type { Metadata } from 'next';
import './globals.css';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import { SITE_URL } from '../lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Smart Shopping India | Useful Finds & Buying Guides',
    template: '%s | Smart Shopping India',
  },
  description: 'Practical product recommendations, buying guides and smart shopping ideas for India.',
  openGraph: { siteName: 'Smart Shopping India', locale: 'en_IN', type: 'website' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
