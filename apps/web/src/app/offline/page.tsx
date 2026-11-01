import type { Metadata } from 'next';
import { OfflinePanel } from '@/components/offline-panel';

export const metadata: Metadata = {
  title: 'Offline',
  description:
    'Install the Kitolune shell and the optional PDFium pack, then check that merge still opens without a connection.',
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Offline</h1>
      <p className="mt-4 text-lg">
        Merge works offline after this site has been opened once and the application cache has
        finished installing. PDF Studio needs its own pack. Clearing browser data removes both.
      </p>
      <div className="mt-8">
        <OfflinePanel />
      </div>
    </main>
  );
}
