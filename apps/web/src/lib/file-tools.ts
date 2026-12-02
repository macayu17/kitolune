import { unzipSync, type UnzipFileInfo } from 'fflate';

export const FILE_READ_LIMIT = 32 * 1024 * 1024;
export const ZIP_ENTRY_LIMIT = 200;
export const ZIP_EXPAND_LIMIT = 64 * 1024 * 1024;
export const DATA_URI_LIMIT = 256 * 1024;

export function acceptZipEntry(
  file: Pick<UnzipFileInfo, 'name' | 'originalSize' | 'compression'>,
  state: { entries: number; total: number },
): void {
  state.entries += 1;
  if (state.entries > ZIP_ENTRY_LIMIT) throw new Error('This ZIP has more than 200 entries.');
  const parts = file.name.split('/');
  if (!file.name || file.name.startsWith('/') || file.name.includes('\\') || parts.includes('..')) {
    throw new Error('This ZIP entry path is not supported.');
  }
  if (file.compression !== 0 && file.compression !== 8) {
    throw new Error('This ZIP uses a compression method this tool does not open.');
  }
  if (file.originalSize < 0 || state.total + file.originalSize > ZIP_EXPAND_LIMIT) {
    throw new Error('This ZIP expands beyond 64 MiB.');
  }
  state.total += file.originalSize;
}

export function readZip(bytes: Uint8Array): Record<string, Uint8Array> {
  if (bytes.byteLength > FILE_READ_LIMIT) throw new Error('The file exceeds 32 MiB.');
  const state = { entries: 0, total: 0 };
  return unzipSync(bytes, {
    filter(file) {
      acceptZipEntry(file, state);
      return true;
    },
  });
}

export function dataUri(bytes: Uint8Array, type: string): string {
  if (bytes.byteLength > DATA_URI_LIMIT) {
    throw new Error('A data URI is limited to 256 KiB so the result is not cut off.');
  }
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return `data:${type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

export function uniqueZipName(name: string, used: Set<string>): string {
  const cleaned = name.replace(/[\\/]/g, '-').replace(/\0/g, '').trim() || 'file';
  if (!used.has(cleaned)) {
    used.add(cleaned);
    return cleaned;
  }
  const dot = cleaned.lastIndexOf('.');
  const stem = dot > 0 ? cleaned.slice(0, dot) : cleaned;
  const ext = dot > 0 ? cleaned.slice(dot) : '';
  let index = 2;
  let candidate = `${stem} (${index})${ext}`;
  while (used.has(candidate)) {
    index += 1;
    candidate = `${stem} (${index})${ext}`;
  }
  used.add(candidate);
  return candidate;
}

export function duplicateGroups(rows: Array<{ name: string; hash: string }>): string[][] {
  const groups = new Map<string, string[]>();
  for (const row of rows) {
    const names = groups.get(row.hash) ?? [];
    names.push(row.name);
    groups.set(row.hash, names);
  }
  return [...groups.values()].filter((names) => names.length > 1);
}

const digestLengths: Record<number, 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512'> = {
  40: 'SHA-1',
  64: 'SHA-256',
  96: 'SHA-384',
  128: 'SHA-512',
};

/** Read a pasted checksum (any case, spaces, or "hash  filename" lines) and pick its algorithm by length. */
export function parseExpectedDigest(text: string): {
  hex: string;
  algorithm: (typeof digestLengths)[number];
} {
  const hex = (
    text
      .trim()
      .split(/\s+/)
      .find((part) => /^[\da-f]+$/i.test(part)) ?? ''
  ).toLowerCase();
  const algorithm = digestLengths[hex.length];
  if (!algorithm)
    throw new Error(
      'Paste a SHA-1, SHA-256, SHA-384 or SHA-512 checksum: 40, 64, 96 or 128 hex characters.',
    );
  return { hex, algorithm };
}

export async function digestHex(algorithm: string, bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest(algorithm, bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}
