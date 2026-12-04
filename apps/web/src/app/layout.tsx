import type { Metadata, Viewport } from 'next';
import './globals.css';

// Absolute base for og:image / og:url. Link previews (Facebook, LinkedIn, …)
// need an absolute image URL; without this Next falls back to the per-deploy
// *.vercel.app address, which can sit behind Vercel's deployment protection.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://secondhand-deal-finder-web.vercel.app';
const DESCRIPTION = 'Jedno hledání na Bazoši, Sbazaru i Vintedu – nejvýhodnější nabídky uvidíte jako první.';
const OG_IMAGE = {
  // Absolute on purpose: in dev, Next resolves relative image URLs against
  // localhost even when metadataBase is set.
  url: `${SITE_URL}/og-image.png`,
  width: 1200,
  height: 630,
  alt: 'Z druhé ruky – jedno hledání na Bazoši, Sbazaru i Vintedu, zdarma',
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Z druhé ruky',
  description: DESCRIPTION,
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'Z druhé ruky',
    statusBarStyle: 'default',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
  openGraph: {
    title: 'Z druhé ruky',
    description: DESCRIPTION,
    url: '/',
    siteName: 'Z druhé ruky',
    type: 'website',
    locale: 'cs_CZ',
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Z druhé ruky',
    description: DESCRIPTION,
    images: [OG_IMAGE.url],
  },
};

export const viewport: Viewport = {
  themeColor: '#0284c7',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
