import { describe, expect, it } from 'vitest';
import { parseOfflineManifest } from './manifest';
import { APP_VERSION } from './types';

const asset = {
  url: '/workers/merge.abc.js',
  bytes: 50,
  sha256: 'a'.repeat(64),
  mime: 'text/javascript',
};
const manifest = {
  appVersion: APP_VERSION,
  coreVersion: 'a'.repeat(16),
  coreAssets: [asset],
  packs: [
    {
      id: 'merge-pdf',
      version: 'b'.repeat(16),
      assets: [asset],
      expectedBytes: 50,
      compatibleAppVersions: [APP_VERSION],
    },
  ],
};

describe('offline manifest trust boundary', () => {
  it('accepts a compatible, bounded manifest and refuses incompatible versions', () => {
    expect(parseOfflineManifest(manifest)).toEqual(manifest);
    expect(() => parseOfflineManifest({ ...manifest, appVersion: 'other' })).toThrow();
    expect(() =>
      parseOfflineManifest({ ...manifest, packs: [{ ...manifest.packs[0], expectedBytes: 1 }] }),
    ).toThrow();
  });
  it.each([
    'https://external.invalid/worker.js',
    '//external.invalid/worker.js',
    '/a/../private',
    '/worker.js?filename=private',
    '/%2e%2e/private',
  ])('refuses unsafe asset URL %s', (url) => {
    expect(() => parseOfflineManifest({ ...manifest, coreAssets: [{ ...asset, url }] })).toThrow();
  });
});
