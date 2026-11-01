import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { SiteHeader } from '@/components/site-header';
import { ServiceWorkerRegistration } from '@/components/service-worker-registration';
import { site } from '@/lib/site';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: site.name,
    template: '%s | Kitolune',
  },
  description: 'Local document tools that keep files on this device.',
  applicationName: site.name,
  robots: { index: false, follow: false },
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon.svg' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <script src="/theme-init.js" />
      </head>
      <body className="font-sans antialiased">
        <a className="skip-link" href="#content" tabIndex={0}>
          Skip to content
        </a>
        <SiteHeader />
        <div id="content">{children}</div>
        <footer className="site-container site-footer">
          <div>
            <span className="footer-wordmark">Kitolune</span>
            <span className="footer-note">Built for your browser.</span>
          </div>
          <nav aria-label="Information">
            <a href="/privacy/">Privacy</a>
            <a href="/offline/">Offline setup</a>
          </nav>
        </footer>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}
