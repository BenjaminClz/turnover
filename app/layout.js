import './globals.css';
import './site.css';
import CookieBanner from '@/components/CookieBanner';
import SiteFooter from '@/components/site/SiteFooter';
import { SITE_URL } from '@/lib/site';
import { SECOURS_PHOTO } from '@/lib/images';
import { Analytics } from '@vercel/analytics/react';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Turnover — Le marché des transferts amateurs',
  description: 'Joueurs, clubs et staff du sport amateur se trouvent, se suivent et se contactent.',
  openGraph: {
    type: 'website',
    siteName: 'Turnover',
    locale: 'fr_FR',
    title: 'Turnover — Le marché des transferts amateurs',
    description: 'Joueurs, clubs et staff du sport amateur se trouvent, se suivent et se contactent.',
  },
  twitter: { card: 'summary_large_image' },
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Turnover' },
};

export const viewport = {
  themeColor: '#0B1F1A',
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/anton-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="icon" href="/icons/icon-192.png" />
        {/* L'invitation à installer arrive parfois avant le reste de la page : on la garde pour le bouton « Installer » */}
        <script dangerouslySetInnerHTML={{ __html: SECOURS_PHOTO + "addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__tvInstall=e;dispatchEvent(new Event('tv-install'))});addEventListener('appinstalled',function(){window.__tvInstall=null;dispatchEvent(new Event('tv-install'))})" }} />
      </head>
      <body>
        {children}
        <SiteFooter />
        <CookieBanner />
        <Analytics />
      </body>
    </html>
  );
}

