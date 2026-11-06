import { informationMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { OfflinePanel } from '@/components/offline-panel';

export const metadata: Metadata = informationMetadata(
  '/offline/',
  'Use PDF and file tools offline | Kitolune',
  'Set up Kitolune once, then use its PDF, image and file tools without internet. Check storage, add optional packs and see the offline limits.',
);

export default function OfflinePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-4xl font-semibold">Use Kitolune offline</h1>
      <p className="mt-4 text-lg">
        Open this site once while online and let setup finish. After that, the tools open and run
        without internet, and your files stay on your device. It is not available on a first visit
        with no connection. PDF Studio needs its own pack, and clearing browser data removes what
        was downloaded.
      </p>
      <p className="mt-4">
        AI tools use an optional model download. Install or remove it from{' '}
        <a className="underline" href="/ai/document-search/">
          Semantic document search
        </a>{' '}
        or{' '}
        <a className="underline" href="/ai/text-similarity/">
          Text similarity
        </a>
        . The model is shared between these tools; documents and embeddings stay on this device.
      </p>
      <div className="mt-8">
        <OfflinePanel />
      </div>
    </main>
  );
}
