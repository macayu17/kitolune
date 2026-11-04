import { FILE_READ_LIMIT, ZIP_EXPAND_LIMIT } from './file-tools';

export interface ArchiveRequest {
  operation: 'create' | 'extract' | 'list';
  files: File[];
}

export interface ArchiveResult {
  note: string;
  files: Array<{ name: string; label: string; buffer: ArrayBuffer }>;
}

export function parseArchiveRequest(value: unknown): ArchiveRequest {
  if (!value || typeof value !== 'object') throw new Error('Invalid archive request.');
  const row = value as Partial<ArchiveRequest>;
  if (!['create', 'extract', 'list'].includes(row.operation ?? ''))
    throw new Error('Invalid archive operation.');
  if (!Array.isArray(row.files) || !row.files.length || row.files.length > 20)
    throw new Error('Choose between 1 and 20 files.');
  if (row.operation !== 'create' && row.files.length !== 1) throw new Error('Choose one ZIP file.');
  for (const file of row.files) {
    if (!(file instanceof File) || !file.name || file.name.length > 1024)
      throw new Error('This file is not supported.');
    if (file.size > FILE_READ_LIMIT) throw new Error('A file exceeds 32 MiB.');
  }
  if (row.files.reduce((size, file) => size + file.size, 0) > ZIP_EXPAND_LIMIT)
    throw new Error('Choose up to 64 MiB of files in total.');
  return { operation: row.operation!, files: row.files };
}
