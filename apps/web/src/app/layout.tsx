import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Z druhé ruky',
  description: 'Jedno hledání na Bazoši, Sbazaru i Vintedu – nejvýhodnější nabídky uvidíte jako první.',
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
    description: 'Jedno hledání na Bazoši, Sbazaru i Vintedu – nejvýhodnější nabídky uvidíte jako první.',
    type: 'website',
    locale: 'cs_CZ',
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
