import { zipSync } from 'fflate';
import { parseArchiveRequest, type ArchiveResult } from './archive-request';
import { readZip, uniqueZipName } from './file-tools';

function buffer(bytes: Uint8Array): ArrayBuffer {
  return Uint8Array.from(bytes).buffer;
}

export async function processArchive(value: unknown): Promise<ArchiveResult> {
  const request = parseArchiveRequest(value);
  if (request.operation === 'create') {
    const packed: Record<string, Uint8Array> = Object.create(null);
    const used = new Set<string>();
    let renamed = false;
    for (const file of request.files) {
      const name = uniqueZipName(file.name, used);
      renamed ||= name !== file.name;
      packed[name] = new Uint8Array(await file.arrayBuffer());
    }
    return {
      note: renamed
        ? `${request.files.length} files are packed. Matching names were numbered so every file is kept.`
        : `${request.files.length} files are packed.`,
      files: [
        {
          name: 'kitolune-files.zip',
          label: 'Download ZIP',
          buffer: buffer(zipSync(packed, { level: 0 })),
        },
      ],
    };
  }
  const entries = readZip(new Uint8Array(await request.files[0]!.arrayBuffer()));
  const names = Object.keys(entries);
  const used = new Set<string>();
  return {
    note:
      names.map((name) => `${name}: ${entries[name]!.byteLength} bytes`).join('\n') ||
      'The ZIP is empty.',
    files:
      request.operation === 'list'
        ? []
        : names
            .filter((name) => !name.endsWith('/'))
            .map((name) => ({
              name: uniqueZipName(name.split('/').at(-1) || 'file', used),
              label: `Download ${name}`,
              buffer: buffer(entries[name]!),
            })),
  };
}
