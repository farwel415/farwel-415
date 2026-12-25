import type { Metadata, Viewport } from 'next';
import { Outfit } from 'next/font/google';
import Nav from '@/components/Nav';
import Footer from '@/components/Footer';
import { SITE_URL } from '@/lib/site';
import './globals.css';

const font = Outfit({ subsets: ['latin'], weight: ['300', '400', '500', '600'], variable: '--font' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'Farwel 415: no goodbye for open weights', template: '%s · Farwel' },
  description: 'Farwel 415 is a small open model sealed onchain piece by piece. It runs on whole numbers in your browser, and every line it writes can be rerun and checked.',
  openGraph: { title: 'Farwel 415', description: 'An open model sealed onchain, piece by piece. Awake, and checkable.', type: 'website', images: ['/og.jpg'] },
  twitter: { card: 'summary_large_image', site: '@Farwel415', creator: '@Farwel415' },
};
export const viewport: Viewport = { themeColor: '#090b12' };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <Nav />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
