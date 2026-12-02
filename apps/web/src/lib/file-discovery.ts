export type FileKind =
  | 'PDF'
  | 'PNG'
  | 'JPEG'
  | 'WebP'
  | 'GIF'
  | 'SVG'
  | 'JSON'
  | 'CSV'
  | 'TSV'
  | 'Text'
  | 'ZIP'
  | 'Audio'
  | 'Video'
  | 'Unknown';

export const INTAKE_LIMIT = 64 * 1024 * 1024;

export function validateIntake(files: readonly File[]): void {
  if (!files.length) throw new Error('Choose at least one file.');
  if (files.length > 20) throw new Error('Choose up to 20 files at a time.');
  if (files.some((file) => file.size === 0)) throw new Error('An empty file cannot be opened.');
  if (files.some((file) => file.size > 32 * 1024 * 1024))
    throw new Error('Choose files up to 32 MiB each.');
  if (files.reduce((total, file) => total + file.size, 0) > INTAKE_LIMIT)
    throw new Error('Choose up to 64 MiB in total.');
}

// Only a bounded prefix is inspected here; the selected tool validates the full structure.
export async function identifyFile(file: File): Promise<FileKind> {
  const bytes = new Uint8Array(await file.slice(0, 8192).arrayBuffer());
  const starts = (...prefix: number[]) => prefix.every((byte, index) => bytes[index] === byte);
  const ascii = new TextDecoder().decode(bytes);
  if (ascii.startsWith('%PDF-')) return 'PDF';
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return 'PNG';
  if (starts(255, 216, 255)) return 'JPEG';
  if (/^GIF8[79]a/.test(ascii)) return 'GIF';
  if (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WEBP') return 'WebP';
  if (starts(80, 75, 3, 4) || starts(80, 75, 5, 6)) return 'ZIP';
  if (
    ascii.startsWith('ID3') ||
    ascii.startsWith('fLaC') ||
    ascii.startsWith('OggS') ||
    (ascii.startsWith('RIFF') && ascii.slice(8, 12) === 'WAVE')
  )
    return 'Audio';
  if (ascii.slice(4, 8) === 'ftyp' || starts(26, 69, 223, 163)) return 'Video';
  if (bytes.some((byte) => byte === 0 || byte < 9 || (byte > 13 && byte < 32))) return 'Unknown';
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes, {
      stream: file.size > bytes.length,
    });
  } catch {
    return 'Unknown';
  }
  const trimmed = text.trimStart();
  if (/^(?:<\?xml[^>]*>\s*)?<svg[\s>]/i.test(trimmed)) return 'SVG';
  if (/^[{[]/.test(trimmed)) return 'JSON';
  if (/\.csv$/i.test(file.name) && trimmed) return 'CSV';
  if (/\.tsv$/i.test(file.name) && trimmed) return 'TSV';
  // A misleading binary/document extension must not be offered as ordinary text.
  if (/\.(pdf|png|jpe?g|webp|gif|zip|docx?|xlsx?|pptx?|mp[34]|woff2?|ttf)$/i.test(file.name))
    return 'Unknown';
  return trimmed ? 'Text' : 'Unknown';
}

const imageKinds: FileKind[] = ['PNG', 'JPEG', 'WebP', 'GIF', 'SVG'];
export function suggestedToolIds(kinds: FileKind[]): string[] {
  if (!kinds.length) return [];
  const single = kinds.length === 1;
  if (kinds.every((kind) => kind === 'PDF'))
    return single
      ? [
          'split-pdf',
          'compress-pdf',
          'rotate-pdf',
          'extract-pdf-pages',
          'pdf-to-images',
          'extract-pdf-text',
          'workflow-builder',
        ]
      : ['merge-pdf', 'workflow-builder'];
  if (kinds.every((kind) => imageKinds.includes(kind))) {
    const ids = single
      ? ['image-resize', 'image-compress', 'image-convert']
      : ['batch-image-resize', 'batch-image-compress'];
    if (kinds.every((kind) => kind === 'PNG' || kind === 'JPEG')) ids.push('images-to-pdf');
    return ids;
  }
  if (single && kinds[0] === 'JSON') return ['json-formatter', 'json-validator', 'json-to-csv'];
  if (single && kinds[0] === 'CSV')
    return ['csv-to-json', 'csv-analyzer', 'csv-column-picker', 'csv-to-tsv'];
  if (single && kinds[0] === 'TSV') return ['tsv-to-csv'];
  if (kinds.length === 2 && kinds.every((kind) => kind === 'CSV')) return ['csv-merge'];
  if (single && kinds[0] === 'Text') return ['word-counter', 'text-case', 'remove-duplicate-lines'];
  if (single && kinds[0] === 'ZIP') return ['archive-browser', 'zip-extractor'];
  return ['file-type-detector', 'hex-viewer', 'file-size-analyzer'].filter(
    (id) => single || id === 'file-size-analyzer',
  );
}
