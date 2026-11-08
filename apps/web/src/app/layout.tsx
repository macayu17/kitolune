import { BrandLogo } from '@/components/brand-logo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { SiteHeader } from '@/components/site-header';
import { PageHeader } from '@/components/page-header';
import { AnalyticsConsent } from '@/components/analytics-consent';
import { ServiceWorkerRegistration } from '@/components/service-worker-registration';
import { Tooltips } from '@/components/tooltips';
import { site } from '@/lib/site';
import './globals.css';
import './dashboard.css';
import './workspace.css';
import './tool-workspace.css';
import './business-codes.css';
import './signature.css';
import './motion.css';
import './home.css';
import './mobile.css';

const paperMono = localFont({
  src: '../fonts/PaperMono-Variable.woff2',
  variable: '--font-paper-mono',
  weight: '100 800',
  display: 'swap',
});
const doto = localFont({
  src: '../fonts/Doto-Variable.woff2',
  variable: '--font-doto',
  weight: '100 900',
  display: 'swap',
});

export const metadata: Metadata = {
  ...(site.publicOrigin ? { metadataBase: new URL(site.publicOrigin) } : {}),
  title: {
    default: site.name,
    template: '%s | Kitolune',
  },
  description:
    'Private PDF, image and file tools that run on your device and work offline after setup.',
  applicationName: site.name,
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/icons/icon-180.png',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${paperMono.variable} ${doto.variable}`}>
      <head>
        <script src="/theme-init.js" />
      </head>
      <body className="font-sans antialiased">
        <a className="skip-link" href="#content" tabIndex={0}>
          Skip to content
        </a>
        <PageHeader>
          <SiteHeader />
        </PageHeader>
        <div id="content">{children}</div>
        <footer className="site-container site-footer">
          <div>
            <span className="footer-wordmark">
              <BrandLogo />
            </span>
            <span className="footer-note">{site.tagline}</span>
          </div>
          <nav aria-label="Information">
            <a href="/tools/">All tools</a>
            <a href="/about/">About</a>
            <a href="/contact/">Contact</a>
            <a href="/contact/#feedback">Feedback</a>
            <a href="/changelog/">Changelog</a>
            <a href="/how-it-works/">How it works</a>
            <a href="/privacy/">Privacy</a>
            <a href="/analytics/">Analytics</a>
            <a href="/offline/">Offline setup</a>
          </nav>
        </footer>
        <ServiceWorkerRegistration />
        <AnalyticsConsent />
        <Tooltips />
      </body>
    </html>
  );
}
