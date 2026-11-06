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

async function createLocalWorker(
  signal: AbortSignal,
  name: 'merge' | 'string' | 'image' | 'archive' | 'codes',
): Promise<WorkerLike> {
  try {
    const manifest = await readOfflineManifest(signal);
    const pack = manifest.packs.find((item) => item.id === 'merge-pdf');
    const asset = pack?.assets.find((item) => item.url.startsWith(`/workers/${name}.`));
    if (!pack || !asset) throw new Error('Missing pack.');
    const bytes = await readPackAsset(pack, asset, signal);
    if (signal.aborted) throw new Error('Cancelled.');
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
