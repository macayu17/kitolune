export interface PackAsset {
  url: string;
  bytes: number;
  sha256: string;
  mime: string;
}

export interface OfflinePack {
  id: string;
  version: string;
  assets: PackAsset[];
  expectedBytes: number;
  capabilities: string[];
  compatibleAppVersions: string[];
}

export interface OfflineManifest {
  appVersion: string;
  coreVersion: string;
  coreAssets: PackAsset[];
  packs: OfflinePack[];
}

export const APP_VERSION = '0.1.0-m0';
export const STUDIO_PACK_ID = 'pdf-studio';
