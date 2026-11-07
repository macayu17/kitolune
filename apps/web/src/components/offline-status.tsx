'use client';

import { useEffect, useState } from 'react';

const labels = {
  setup: 'On-device tools',
  ready: 'Ready offline',
  offline: 'You are offline',
} as const;

/** Reports the real service worker and cache state, so "Ready offline" is never a promise. */
export function OfflineStatus() {
  const [state, setState] = useState<keyof typeof labels>('setup');

  useEffect(() => {
    let disposed = false;
    const refresh = async () => {
      try {
        const { readOfflineManifest, verifyCache } = await import('@/lib/studio-pack');
        const manifest = await readOfflineManifest();
        const registration = await navigator.serviceWorker?.getRegistration();
        const installed =
          !!registration?.active &&
          (await verifyCache(`kitolune-core-${manifest.coreVersion}`, manifest.coreAssets));
        if (disposed) return;
        const next = installed ? (navigator.onLine ? 'ready' : 'offline') : 'setup';
        document.documentElement.dataset.offline = next;
        setState(next);
      } catch {
        if (!disposed) setState('setup');
      }
    };
    // Wait for the page to settle: this reads a large manifest that first paint does not need.
    const start = window.setTimeout(() => {
      void refresh();
      void navigator.serviceWorker?.ready.then(refresh);
    }, 2500);
    navigator.serviceWorker?.addEventListener('controllerchange', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      disposed = true;
      window.clearTimeout(start);
      navigator.serviceWorker?.removeEventListener('controllerchange', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  return (
    <a className="dashboard-local-note" href="/offline/" data-offline-state={state}>
      <span className="local-status-dot" aria-hidden="true" />
      <span>
        {labels[state]}
        <span className="sidebar-local-detail">Your files stay with you.</span>
      </span>
    </a>
  );
}
