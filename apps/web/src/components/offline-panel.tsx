'use client';

import { useEffect, useRef, useState } from 'react';
import { clearPreferences } from '@kitolune/local-storage';
import { Button } from '@kitolune/ui';
import {
  PackError,
  findStudioPack,
  installStudioPack,
  installAssets,
  packCacheName,
  verifyCache,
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
  const [coreReady, setCoreReady] = useState(false);
  const [supportsStudio, setSupportsStudio] = useState(false);
  const [mergeReady, setMergeReady] = useState(false);
  const [packVersion, setPackVersion] = useState('');
  const installRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setSupportsStudio(typeof OffscreenCanvas !== 'undefined');
    const updateOnline = () => setOnline(navigator.onLine);
    updateOnline();
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    void refresh();
    navigator.serviceWorker?.addEventListener('controllerchange', refresh);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
      navigator.serviceWorker?.removeEventListener('controllerchange', refresh);
      installRef.current?.abort();
    };
  }, []);

  async function refresh(): Promise<void> {
    try {
      const manifest = await readOfflineManifest();
      const registration = await navigator.serviceWorker?.getRegistration();
      const coreInstalled = await verifyCache(
        `kitolune-core-${manifest.coreVersion}`,
        manifest.coreAssets,
      );
      const merge = manifest.packs.find((item) => item.id === 'merge-pdf');
      setCoreReady(coreInstalled);
      setMergeReady(!!merge && (await isStudioPackInstalled(merge)));
      setMessage(
        registration?.active && coreInstalled
          ? `Application cache ${manifest.coreVersion} is installed and verified.`
          : 'The application cache is not installed yet. Keep this page open while online.',
      );
      const pack = findStudioPack(manifest);
      setPackBytes(pack.expectedBytes);
      setPackVersion(pack.version);
      setPackReady(await isStudioPackInstalled(pack));
    } catch (caught) {
      setMessage(
        caught instanceof PackError
          ? caught.safeMessage
          : 'Offline manifest could not be read. Reopen this page while online.',
      );
    }
    if (navigator.storage?.estimate) {
      try {
        const next = await navigator.storage.estimate();
        setEstimate({ usage: next.usage ?? null, quota: next.quota ?? null });
      } catch {
        setEstimate({ usage: null, quota: null });
      }
    }
  }

  async function install(): Promise<void> {
    const controller = new AbortController();
    installRef.current = controller;
    setInstalling(true);
    setMessage('Downloading the PDFium pack from this site and checking its hash.');
    try {
      await installStudioPack(controller.signal, (completed, total) =>
        setMessage(`Verified ${formatMegabytes(completed)} of ${formatMegabytes(total)}.`),
      );
      setPackReady(true);
      setMessage('PDF Studio pack verified and saved on this device.');
    } catch (caught) {
      setMessage(
        caught instanceof PackError ? caught.safeMessage : 'The PDFium pack could not be saved.',
      );
    } finally {
      setInstalling(false);
      installRef.current = null;
    }
  }

  async function repair(): Promise<void> {
    const controller = new AbortController();
    installRef.current = controller;
    setInstalling(true);
    try {
      const manifest = await readOfflineManifest(controller.signal);
      await installAssets(
        `kitolune-core-${manifest.coreVersion}`,
        manifest.coreAssets,
        controller.signal,
      );
      const merge = manifest.packs.find((item) => item.id === 'merge-pdf');
      if (!merge) throw new PackError('The merge pack is missing from this build.');
      await installAssets(packCacheName(merge), merge.assets, controller.signal);
      await refresh();
    } catch (caught) {
      setMessage(
        caught instanceof PackError
          ? caught.safeMessage
          : 'Offline repair failed. Reconnect and retry.',
      );
    } finally {
      setInstalling(false);
      installRef.current = null;
    }
  }

  async function removeStudio(): Promise<void> {
    const pack = findStudioPack(await readOfflineManifest());
    await caches.delete(packCacheName(pack));
    setPackReady(false);
    setMessage('PDF Studio pack removed from this device.');
  }

  async function forgetLocalPreferences(): Promise<void> {
    await clearPreferences().catch(() => undefined);
    try {
      localStorage.removeItem('kitolune.theme');
    } catch {
      /* Storage may be disabled. */
    }
    delete document.documentElement.dataset.theme;
    setMessage('Saved theme preference removed. Documents were not stored by this build.');
  }

  return (
    <div className="space-y-4">
      <p role="status">{message}</p>
      <p className="text-sm text-muted">
        Connection hint: {online ? 'online' : 'offline'}. This hint comes from the browser and can
        be wrong.
      </p>
      <p className="text-sm text-muted">
        Storage estimate:{' '}
        {estimate.usage === null || estimate.quota === null
          ? 'not reported by this browser'
          : `${formatMegabytes(estimate.usage)} used of about ${formatMegabytes(estimate.quota)}`}
        . The quota is not a promise that the browser will keep the cache.
      </p>
      <article className="rounded-control border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">Application shell and PDF page tools</h2>
        <p className="mt-1 text-sm text-muted">
          Installed automatically on the first online visit. Includes the local PDF page tools,
          their shared worker, and the font.
        </p>
        <p className="mt-2 text-sm">
          {coreReady && mergeReady
            ? 'Shell and PDF page tools verified on this device.'
            : 'Some assets are missing or changed. Reconnect to repair offline installation.'}
        </p>
        <Button
          variant="quiet"
          disabled={!online || installing || (coreReady && mergeReady)}
          onClick={() => void repair()}
        >
          Repair shell and PDF page tools
        </Button>
      </article>
      <article className="rounded-control border border-line bg-surface p-4">
        <h2 className="text-lg font-semibold">PDF Studio pack</h2>
        {!supportsStudio ? (
          <p className="mt-2 text-sm">
            This browser lacks worker canvas support. PDF Studio is unavailable here.
          </p>
        ) : null}
        <p className="mt-1 text-sm text-muted">
          {packReady
            ? `Verified on this device. Version ${packVersion}, ${formatMegabytes(packBytes ?? 0)}.`
            : `Not installed. Studio cannot render offline until this pack is saved${
                packBytes ? ` (about ${formatMegabytes(packBytes)})` : ''
              }.`}
        </p>
        <div className="mt-3">
          <Button
            onClick={() => void install()}
            disabled={!online || installing || packReady || !supportsStudio}
          >
            Install PDF Studio pack
          </Button>
          {packReady ? (
            <Button variant="quiet" onClick={() => void removeStudio()}>
              Remove Studio pack
            </Button>
          ) : null}
        </div>
      </article>
      <div className="flex flex-wrap gap-2">
        {installing ? (
          <Button variant="quiet" onClick={() => installRef.current?.abort()}>
            Cancel download
          </Button>
        ) : null}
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
