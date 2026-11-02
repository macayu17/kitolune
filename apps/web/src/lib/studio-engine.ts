import type { WebWorkerEngine } from '@embedpdf/engines/worker';
import type { LoadedWasm } from './studio-pack';

export interface StudioEngine {
  engine: WebWorkerEngine;
  readonly disposed: boolean;
  dispose(): void;
}

export async function createStudioEngine(
  pack: LoadedWasm,
  signal: AbortSignal,
): Promise<StudioEngine> {
  const { WebWorkerEngine } = await import('@embedpdf/engines/worker');
  if (signal.aborted) throw new Error('Viewer closed.');
  const worker = new Worker(pack.workerUrl, { type: 'module' });
  const engine = new WebWorkerEngine(worker);
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    signal.removeEventListener('abort', dispose);
    worker.terminate();
    for (const task of engine.tasks.values()) {
      task.reject({ code: 1, message: 'The viewer worker stopped. Close and reopen the file.' });
    }
    engine.tasks.clear();
  };
  worker.addEventListener('error', dispose);
  worker.addEventListener('messageerror', dispose);
  worker.addEventListener('message', (event: MessageEvent<{ type?: string }>) => {
    if (event.data?.type === 'startup-error') dispose();
  });
  signal.addEventListener('abort', dispose, { once: true });
  const timer = setTimeout(dispose, 30_000);
  try {
    worker.postMessage({ type: 'initialize', wasm: pack.bytes });
    await engine.readyTask.toPromise();
    return {
      engine,
      dispose,
      get disposed() {
        return disposed;
      },
    };
  } catch {
    dispose();
    throw new Error('PDFium could not start in this browser.');
  } finally {
    clearTimeout(timer);
  }
}
