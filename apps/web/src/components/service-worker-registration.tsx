'use client';

import { useEffect, useState } from 'react';
import { Button } from '@kitolune/ui';

export function ServiceWorkerRegistration() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState<ServiceWorker | null>(null);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let disposed = false;
    let registration: ServiceWorkerRegistration | undefined;
    const workers = new Set<ServiceWorker>();
    const refresh = () => {
      if (!disposed) setWaiting(registration?.waiting ?? null);
    };
    const observe = () => {
      const worker = registration?.installing;
      if (worker && !workers.has(worker)) {
        workers.add(worker);
        worker.addEventListener('statechange', refresh);
      }
      refresh();
    };
    void navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((result) => {
        if (disposed) return;
        registration = result;
        registration.addEventListener('updatefound', observe);
        observe();
      })
      .catch(() => undefined);
    return () => {
      disposed = true;
      registration?.removeEventListener('updatefound', observe);
      for (const worker of workers) worker.removeEventListener('statechange', refresh);
    };
  }, []);
  if (!waiting || waiting === dismissed) return null;
  return (
    <div className="app-update-notice" role="status" aria-label="Application update">
      <div>
        <p>
          <strong>Update downloaded.</strong>
        </p>
        <p>
          Save any downloads you want to keep. Close all Kitolune tabs and reopen to apply the
          update.
        </p>
      </div>
      <Button variant="quiet" onClick={() => setDismissed(waiting)}>
        Later
      </Button>
    </div>
  );
}
