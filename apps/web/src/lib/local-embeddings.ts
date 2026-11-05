import { JobError } from '@kitolune/processing-core';
import { packCacheName, readOfflineManifest, readPackAsset, verifyCache } from './studio-pack';

export async function runLocalEmbeddings(
  texts: string[],
  {
    signal,
    onProgress,
  }: { signal: AbortSignal; onProgress?: (completed: number, total: number) => void },
): Promise<number[][]> {
  if (
    !texts.length ||
    texts.length > 129 ||
    texts.some((text) => !text.trim() || text.length > 2000) ||
    texts.reduce((sum, text) => sum + text.length, 0) > 120000
  )
    throw new Error('Use up to 128 short passages and one query.');
  const urls: string[] = [];
  let worker: Worker | undefined;
  try {
    const manifest = await readOfflineManifest(signal);
    const pack = manifest.packs.find((item) => item.id === 'local-ai');
    if (!pack || !(await verifyCache(packCacheName(pack), pack.assets)))
      throw new JobError(
        'pack-missing',
        'Download or reinstall the local AI tools before running them.',
      );
    const loaded = new Map<string, ArrayBuffer>();
    for (const asset of pack.assets)
      loaded.set(asset.url, await readPackAsset(pack, asset, signal));
    if (signal.aborted) throw new JobError('cancelled', 'AI processing cancelled.');
    function blobUrl(suffix: string) {
      const entry = [...loaded].find(([name]) => name.endsWith(suffix));
      if (!entry) throw new Error('The local AI pack is incomplete. Reinstall it.');
      const url = URL.createObjectURL(new Blob([entry[1]], { type: 'text/javascript' }));
      urls.push(url);
      return url;
    }
    const sdkUrl = blobUrl('/transformers.mjs');
    const runtimeUrl = blobUrl('/runtime/ort-wasm-simd-threaded.mjs');
    const entry = [...loaded].find(([name]) => name.startsWith('/workers/embedding.'));
    const wasm = [...loaded].find(([name]) => name.endsWith('/ort-wasm-simd-threaded.wasm'))?.[1];
    if (!entry || !wasm) throw new Error('The local AI worker/runtime is missing. Reinstall it.');
    const workerUrl = URL.createObjectURL(new Blob([entry[1]], { type: 'text/javascript' }));
    urls.push(workerUrl);
    worker = new Worker(workerUrl, { type: 'module' });
    const model = [...loaded]
      .filter(([name]) => name.startsWith('/ai/models/'))
      .map(([path, bytes]) => ({ path, bytes }));
    return await new Promise<number[][]>((resolve, reject) => {
      let settled = false;
      const stop = () => {
        worker?.terminate();
        finish(new JobError('cancelled', 'AI processing cancelled. Your inputs are unchanged.'));
      };
      const timeout = setTimeout(() => {
        worker?.terminate();
        finish(new Error('The local AI model took too long. Try a shorter input.'));
      }, 120000);
      const finish = (error?: Error, vectors?: number[][]) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        signal.removeEventListener('abort', stop);
        if (error) reject(error);
        else resolve(vectors!);
      };
      signal.addEventListener('abort', stop, { once: true });
      worker!.addEventListener(
        'error',
        () => finish(new Error('The local AI worker stopped. Try again with less text.')),
        { once: true },
      );
      worker!.addEventListener(
        'messageerror',
        () => finish(new Error('The local AI worker returned an unreadable result.')),
        { once: true },
      );
      worker!.addEventListener(
        'message',
        ({
          data,
        }: MessageEvent<{
          type?: string;
          vectors?: number[][];
          completed?: number;
          total?: number;
        }>) => {
          if (settled || signal.aborted) return;
          if (!data || typeof data !== 'object') {
            finish(new Error('The local AI worker returned an invalid message.'));
            return;
          }
          if (
            data.type === 'progress' &&
            Number.isInteger(data.completed) &&
            data.total === texts.length &&
            data.completed! >= 0 &&
            data.completed! <= texts.length
          )
            onProgress?.(data.completed!, data.total);
          if (data.type === 'error')
            finish(
              new Error(
                'The local AI model could not process this input. Your text stayed on this device.',
              ),
            );
          if (data.type === 'result') {
            const vectors = data.vectors;
            if (
              !Array.isArray(vectors) ||
              vectors.length !== texts.length ||
              vectors.some(
                (v) => !Array.isArray(v) || v.length !== 384 || v.some((n) => !Number.isFinite(n)),
              )
            )
              finish(new Error('The local AI model returned an invalid result.'));
            else finish(undefined, vectors);
          }
        },
      );
      if (signal.aborted) {
        stop();
        return;
      }
      try {
        worker!.postMessage({ type: 'embed', texts, sdkUrl, runtimeUrl, wasm, model }, [
          wasm,
          ...model.map((asset) => asset.bytes),
        ]);
      } catch {
        finish(new Error('The local AI worker could not start. Try again with less text.'));
      }
    });
  } finally {
    worker?.terminate();
    for (const url of urls) URL.revokeObjectURL(url);
  }
}
