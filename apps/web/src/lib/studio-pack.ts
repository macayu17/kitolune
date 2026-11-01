import {
  STUDIO_PACK_ID,
  hashesMatch,
  sha256Hex,
  parseOfflineManifest,
  type OfflineManifest,
  type OfflinePack,
  type PackAsset,
} from '@kitolune/offline-manager';

export class PackError extends Error {
  constructor(readonly safeMessage: string) {
    super(safeMessage);
    this.name = 'PackError';
  }
}

export function packCacheName(pack: OfflinePack): string {
  return `kitolune-pack-${pack.id}-${pack.version}`;
}

export async function readOfflineManifest(signal?: AbortSignal): Promise<OfflineManifest> {
  const response = await fetch('/offline-manifest.json', { cache: 'no-store', signal }).catch(
    () => null,
  );
  if (!response?.ok) {
    throw new PackError(
      'The offline manifest is not available. Open this page from the built site.',
    );
  }
  try {
    return parseOfflineManifest(await response.json());
  } catch {
    throw new PackError(
      'The installed application and offline manifest disagree. Reconnect and reload.',
    );
  }
}

export function findStudioPack(manifest: OfflineManifest): OfflinePack {
  const pack = manifest.packs.find((item) => item.id === STUDIO_PACK_ID);
  if (!pack) throw new PackError('The PDF Studio pack is not in this build manifest.');
  return pack;
}

export async function verifyPackAsset(bytes: ArrayBuffer, asset: PackAsset): Promise<boolean> {
  if (bytes.byteLength !== asset.bytes) return false;
  return hashesMatch(await sha256Hex(bytes), asset.sha256);
}

async function readCached(pack: OfflinePack, asset: PackAsset): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  const cache = await caches.open(packCacheName(pack));
  const response = await cache.match(asset.url);
  if (!response) return null;
  const bytes = await response.arrayBuffer();
  if (await verifyPackAsset(bytes, asset)) return bytes;
  await cache.delete(asset.url);
  return null;
}

export interface LoadedWasm {
  bytes: ArrayBuffer;
  workerUrl: string;
  source: 'device' | 'site';
  revoke: () => void;
}

export async function readPackAsset(
  pack: OfflinePack,
  asset: PackAsset,
  signal?: AbortSignal,
): Promise<ArrayBuffer> {
  const cached = await readCached(pack, asset);
  if (cached) return cached;
  if (!navigator.onLine)
    throw new PackError('PDF Studio pack not installed. Reconnect to download it from this site.');
  const response = await fetch(asset.url, {
    cache: 'no-cache',
    signal,
    redirect: 'error',
    credentials: 'omit',
  }).catch(() => null);
  if (!response?.ok)
    throw new PackError('The required tool pack is not installed. Reconnect to download it.');
  const bytes = await response.arrayBuffer();
  if (!(await verifyPackAsset(bytes, asset)))
    throw new PackError('A tool engine failed its integrity check and was not used.');
  return bytes;
}

export async function loadStudioWasm(signal?: AbortSignal): Promise<LoadedWasm> {
  const pack = findStudioPack(await readOfflineManifest(signal));
  const asset = pack.assets.find((item) => item.mime === 'application/wasm');
  if (!asset) throw new PackError('The PDF Studio pack has no engine file.');

  const workerAsset = pack.assets.find((item) => item.url.endsWith('.js'));
  if (!workerAsset) throw new PackError('The PDF Studio worker is missing from this build.');
  const source = (await isStudioPackInstalled(pack)) ? 'device' : 'site';
  const bytes = await readPackAsset(pack, asset, signal);
  const workerBytes = await readPackAsset(pack, workerAsset, signal);
  if (signal?.aborted) throw new PackError('Viewer closed.');
  const workerUrl = URL.createObjectURL(new Blob([workerBytes], { type: 'text/javascript' }));
  let revoked = false;
  return {
    bytes,
    workerUrl,
    source,
    revoke() {
      if (revoked) return;
      revoked = true;
      URL.revokeObjectURL(workerUrl);
    },
  };
}

export async function installAssets(
  cacheName: string,
  assets: PackAsset[],
  signal?: AbortSignal,
  onProgress?: (completed: number, total: number) => void,
): Promise<void> {
  const cache = await caches.open(cacheName);
  const total = assets.reduce((sum, asset) => sum + asset.bytes, 0);
  let completed = 0;
  try {
    for (const asset of assets) {
      if (signal?.aborted) throw new PackError('Pack installation cancelled.');
      const response = await fetch(asset.url, {
        cache: 'reload',
        signal,
        credentials: 'omit',
        redirect: 'error',
      });
      if (!response.ok)
        throw new PackError('A tool pack could not be downloaded. Reconnect and retry.');
      const bytes = await response.arrayBuffer();
      if (!(await verifyPackAsset(bytes, asset)))
        throw new PackError('A tool pack failed its integrity check and was not saved.');
      await cache.put(asset.url, new Response(bytes, { headers: response.headers }));
      completed += asset.bytes;
      onProgress?.(completed, total);
    }
    if (signal?.aborted) throw new PackError('Pack installation cancelled.');
  } catch (error) {
    await caches.delete(cacheName);
    if (signal?.aborted) throw new PackError('Pack installation cancelled.');
    if (error instanceof DOMException && error.name === 'QuotaExceededError')
      throw new PackError('Browser storage is full. Remove a pack and retry.');
    throw error;
  }
}

export async function installStudioPack(
  signal?: AbortSignal,
  onProgress?: (completed: number, total: number) => void,
): Promise<void> {
  const pack = findStudioPack(await readOfflineManifest(signal));
  return installAssets(packCacheName(pack), pack.assets, signal, onProgress);
}

export async function verifyCache(cacheName: string, assets: PackAsset[]): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  const cache = await caches.open(cacheName);
  for (const asset of assets) {
    const response = await cache.match(asset.url);
    if (!response || !(await verifyPackAsset(await response.arrayBuffer(), asset))) return false;
  }
  return true;
}

export async function isStudioPackInstalled(pack: OfflinePack): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  for (const asset of pack.assets) {
    if (!(await readCached(pack, asset))) return false;
  }
  return true;
}
