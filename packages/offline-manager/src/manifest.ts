import { APP_VERSION, type OfflineManifest, type PackAsset } from './types';

function isAsset(value: unknown): value is PackAsset {
  if (!value || typeof value !== 'object') return false;
  const asset = value as PackAsset;
  return (
    typeof asset.url === 'string' &&
    /^\/(?!\/)(?!.*(?:\.\.|[?#\\]))[A-Za-z0-9_./-]*$/.test(asset.url) &&
    Number.isSafeInteger(asset.bytes) &&
    asset.bytes > 0 &&
    asset.bytes <= 25 * 1024 * 1024 &&
    typeof asset.sha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(asset.sha256) &&
    typeof asset.mime === 'string'
  );
}

export function parseOfflineManifest(value: unknown): OfflineManifest {
  if (!value || typeof value !== 'object') throw new Error('Invalid offline manifest.');
  const manifest = value as OfflineManifest;
  if (
    manifest.appVersion !== APP_VERSION ||
    !/^[a-f0-9]{16}$/.test(manifest.coreVersion) ||
    !Array.isArray(manifest.coreAssets) ||
    !manifest.coreAssets.every(isAsset) ||
    !Array.isArray(manifest.packs) ||
    !manifest.packs.length
  )
    throw new Error('Incompatible offline manifest.');
  for (const pack of manifest.packs) {
    if (
      !pack ||
      !/^[a-z0-9-]+$/.test(pack.id) ||
      !/^[a-f0-9]{16}$/.test(pack.version) ||
      !Array.isArray(pack.assets) ||
      !pack.assets.length ||
      !pack.assets.every(isAsset) ||
      !Array.isArray(pack.compatibleAppVersions) ||
      !pack.compatibleAppVersions.includes(APP_VERSION) ||
      pack.expectedBytes !== pack.assets.reduce((sum, asset) => sum + asset.bytes, 0)
    ) {
      throw new Error('Invalid offline pack.');
    }
  }
  return manifest;
}
