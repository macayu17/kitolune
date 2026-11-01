import {
  STUDIO_PACK_ID,
  hashesMatch,
  sha256Hex,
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

export async function readOfflineManifest(): Promise<OfflineManifest> {
  const response = await fetch('/offline-manifest.json', { cache: 'no-store' }).catch(() => null);
  if (!response?.ok) {
    throw new PackError('The offline manifest is not available. Open this page from the built site.');
  }
  return (await response.json()) as OfflineManifest;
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
  url: string;
  source: 'device' | 'site';
  revoke: () => void;
}

export async function loadStudioWasm(): Promise<LoadedWasm> {
  const pack = findStudioPack(await readOfflineManifest());
  const asset = pack.assets.find((item) => item.mime === 'application/wasm');
  if (!asset) throw new PackError('The PDF Studio pack has no engine file.');

  let bytes = await readCached(pack, asset);
  let source: LoadedWasm['source'] = 'device';
  if (!bytes) {
    source = 'site';
    const response = await fetch(asset.url, { cache: 'no-cache' }).catch(() => null);
    if (!response?.ok) {
      throw new PackError('PDF Studio pack not installed. Reconnect to download it from this site.');
    }
    bytes = await response.arrayBuffer();
    if (!(await verifyPackAsset(bytes, asset))) {
      throw new PackError('The PDFium engine failed its integrity check and was not used.');
    }
  }

  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/wasm' }));
  let revoked = false;
  return {
    url,
    source,
    revoke() {
      if (revoked) return;
      revoked = true;
      URL.revokeObjectURL(url);
    },
  };
}

export async function installStudioPack(): Promise<void> {
  const pack = findStudioPack(await readOfflineManifest());
  const cache = await caches.open(packCacheName(pack));
  for (const asset of pack.assets) {
    const response = await fetch(asset.url, { cache: 'reload' }).catch(() => null);
    if (!response?.ok) throw new PackError('The PDFium pack could not be downloaded.');
    const bytes = await response.arrayBuffer();
    if (!(await verifyPackAsset(bytes, asset))) {
      throw new PackError('The PDFium pack failed its integrity check and was not saved.');
    }
    await cache.put(asset.url, new Response(bytes, { headers: { 'content-type': asset.mime } }));
  }
  const names = await caches.keys();
  await Promise.all(
    names
      .filter((name) => name.startsWith(`kitolune-pack-${pack.id}-`) && name !== packCacheName(pack))
      .map((name) => caches.delete(name)),
  );
}

export async function isStudioPackInstalled(pack: OfflinePack): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  for (const asset of pack.assets) {
    if (!(await readCached(pack, asset))) return false;
  }
  return true;
}
