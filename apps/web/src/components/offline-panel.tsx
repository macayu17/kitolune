'use client';

import { useEffect, useState } from 'react';
import { clearPreferences } from '@kitolune/local-storage';
import { Button } from '@kitolune/ui';
import {
  PackError,
  findStudioPack,
  installStudioPack,
  isStudioPackInstalled,
  readOfflineManifest,
} from '@/lib/studio-pack';

interface StorageEstimate {
  usage: number | null;
  quota: number | null;
}

export function OfflinePanel() {
  const [message, setMessage] = useState('Checking the installed application cache.');
  const [estimate, setEstimate] = useState<StorageEstimate>({ usage: null, quota: null });
  const [online, setOnline] = useState(true);
  const [packReady, setPackReady] = useState(false);
  const [packBytes, setPackBytes] = useState<number | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    void refresh();
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  async function refresh(): Promise<void> {
    try {
      const manifest = await readOfflineManifest();
      const registration = await navigator.serviceWorker?.getRegistration();
      const cacheNames = typeof caches === 'undefined' ? [] : await caches.keys();
      const coreInstalled = cacheNames.includes(`kitolune-core-${manifest.coreVersion}`);
      setMessage(
        registration?.active && coreInstalled
          ? `Application cache ${manifest.coreVersion} is installed and verified.`
          : 'The application cache is not installed yet. Keep this page open while online.',
      );
      const pack = findStudioPack(manifest);
      setPackBytes(pack.expectedBytes);
      setPackReady(await isStudioPackInstalled(pack));
    } catch (caught) {
      setMessage(
        caught instanceof PackError
          ? caught.safeMessage
          : 'Offline manifest could not be read. Reopen this page while online.',
      );
    }
    if (navigator.storage?.estimate) {
      const next = await navigator.storage.estimate();
      setEstimate({ usage: next.usage ?? null, quota: next.quota ?? null });
    }
  }

  async function install(): Promise<void> {
    setInstalling(true);
    setMessage('Downloading the PDFium pack from this site and checking its hash.');
    try {
      await installStudioPack();
      setPackReady(true);
      setMessage('PDF Studio pack verified and saved on this device.');
    } catch (caught) {
      setMessage(caught instanceof PackError ? caught.safeMessage : 'The PDFium pack could not be saved.');
    } finally {
      setInstalling(false);
    }
  }

  async function forgetLocalPreferences(): Promise<void> {
    await clearPreferences().catch(() => undefined);
    localStorage.removeItem('kitolune.theme');
    delete document.documentElement.dataset.theme;
    setMessage('Saved theme preference removed. Documents were not stored by this build.');
  }

  return (
    <div className="space-y-4">
      <p role="status">{message}</p>
      <p className="text-sm text-muted">
        Connection hint: {online ? 'online' : 'offline'}. This hint comes from the browser and can be wrong.
      </p>
      <p className="text-sm text-muted">
        Storage estimate:{' '}
        {estimate.usage === null || estimate.quota === null
          ? 'not reported by this browser'
          : `${formatMegabytes(estimate.usage)} used of about ${formatMegabytes(estimate.quota)}`}
        . The quota is not a promise that the browser will keep the cache.
      </p>
      <article className="rounded-control border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">Application shell and merge</h2>
        <p className="mt-1 text-sm text-muted">
          Installed automatically on the first online visit. Includes the merge page, its worker, and the font.
        </p>
      </article>
      <article className="rounded-control border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">PDF Studio pack</h2>
        <p className="mt-1 text-sm text-muted">
          {packReady
            ? 'Verified on this device.'
            : `Not installed. Studio cannot render offline until this pack is saved${
                packBytes ? ` (about ${formatMegabytes(packBytes)})` : ''
              }.`}
        </p>
        <div className="mt-3">
          <Button onClick={() => void install()} disabled={!online || installing}>
            Install PDF Studio pack
          </Button>
        </div>
      </article>
      <div className="flex flex-wrap gap-2">
        <Button variant="quiet" onClick={() => void refresh()}>
          Check again
        </Button>
        <Button variant="quiet" onClick={() => void forgetLocalPreferences()}>
          Delete saved preference
        </Button>
      </div>
    </div>
  );
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
