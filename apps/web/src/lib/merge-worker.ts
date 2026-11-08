import { JobError, type WorkerLike } from '@kitolune/processing-core';
import { readOfflineManifest, readPackAsset } from './studio-pack';

export async function createMergeWorker(signal: AbortSignal): Promise<WorkerLike> {
  return createLocalWorker(signal, 'merge');
}

export async function createStringWorker(signal: AbortSignal): Promise<WorkerLike> {
  return createLocalWorker(signal, 'string');
}

export async function createCodesWorker(signal: AbortSignal): Promise<WorkerLike> {
  return createLocalWorker(signal, 'codes');
}

export async function createImageWorker(signal: AbortSignal): Promise<WorkerLike> {
  return createLocalWorker(signal, 'image');
}

export async function createArchiveWorker(signal: AbortSignal): Promise<WorkerLike> {
  return createLocalWorker(signal, 'archive');
}

type LocalWorkerName = 'merge' | 'string' | 'image' | 'archive' | 'codes';

// ponytail: verified worker code is kept for the page's lifetime, so only the first run pays for
// fetching and checking it. A failed load is forgotten so the next run retries.
const verifiedWorkers = new Map<LocalWorkerName, Promise<ArrayBuffer>>();

function workerCode(name: LocalWorkerName): Promise<ArrayBuffer> {
  let code = verifiedWorkers.get(name);
  if (!code) {
    code = (async () => {
      const manifest = await readOfflineManifest();
      const pack = manifest.packs.find((item) => item.id === 'merge-pdf');
      const asset = pack?.assets.find((item) => item.url.startsWith(`/workers/${name}.`));
      if (!pack || !asset) throw new Error('Missing pack.');
      return readPackAsset(pack, asset);
    })();
    verifiedWorkers.set(name, code);
    code.catch(() => verifiedWorkers.delete(name));
  }
  return code;
}

/** Fetches and verifies a tool's worker while the page is idle, so the first run starts at once. */
export function preloadLocalWorker(name: LocalWorkerName): () => void {
  const start = () => void workerCode(name).catch(() => undefined);
  if (typeof requestIdleCallback === 'function') {
    const handle = requestIdleCallback(start, { timeout: 3000 });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(start, 500);
  return () => clearTimeout(handle);
}

async function createLocalWorker(signal: AbortSignal, name: LocalWorkerName): Promise<WorkerLike> {
  try {
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      const stop = () => reject(new Error('Cancelled.'));
      if (signal.aborted) return stop();
      signal.addEventListener('abort', stop, { once: true });
      workerCode(name)
        .then(resolve, reject)
        .finally(() => signal.removeEventListener('abort', stop));
    });
    const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
    let worker: Worker;
    try {
      worker = new Worker(url, { type: 'module' });
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
    return {
      postMessage: worker.postMessage.bind(worker),
      addEventListener: worker.addEventListener.bind(worker),
      removeEventListener: worker.removeEventListener.bind(worker),
      terminate() {
        worker.terminate();
        URL.revokeObjectURL(url);
      },
    };
  } catch {
    throw new JobError(
      signal.aborted ? 'cancelled' : 'pack-missing',
      signal.aborted
        ? 'The action was cancelled.'
        : name === 'archive'
          ? 'The archive tools pack is missing or failed verification. Reconnect and reinstall it from Offline.'
          : name === 'image'
            ? 'The image tools pack is missing or failed verification. Reconnect and reinstall it from Offline.'
            : 'The PDF page tools pack is missing or failed verification. Reconnect and reinstall it from Offline.',
    );
  }
}
