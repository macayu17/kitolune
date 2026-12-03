import {
  PDFArray,
  PDFDict,
  type PDFDocument,
  PDFHexString,
  PDFName,
  PDFStream,
  PDFString,
} from 'pdf-lib';
import { unzlibSync, zipSync } from 'fflate';
import { JobError } from '@kitolune/processing-core';
import { MERGE_LIMITS } from './limits';
import { loadPdf } from './merge';

const MAX_FILES = 100;
const MAX_BYTES = 16 * 1024 * 1024;

function text(value: unknown): string | undefined {
  return value instanceof PDFString || value instanceof PDFHexString
    ? value.decodeText()
    : undefined;
}

export function attachmentFiles(pdf: PDFDocument) {
  const found = new Map<PDFStream, string>();
  function add(item: unknown) {
    if (!(item instanceof PDFDict)) return;
    const files = item.lookup(PDFName.of('EF'));
    if (!(files instanceof PDFDict)) return;
    for (const key of ['UF', 'F', 'DOS', 'Mac', 'Unix']) {
      const stream = files.lookup(PDFName.of(key));
      if (!(stream instanceof PDFStream)) continue;
      const name = text(item.lookup(PDFName.of('UF'))) ?? text(item.lookup(PDFName.of(key)));
      if (!found.has(stream)) found.set(stream, name || `attachment-${found.size + 1}`);
      return;
    }
  }
  const names = pdf.catalog.lookup(PDFName.of('Names'));
  const pending = names instanceof PDFDict ? [names.lookup(PDFName.of('EmbeddedFiles'))] : [];
  const seen = new Set<PDFDict>();
  while (pending.length) {
    const node = pending.pop();
    if (!(node instanceof PDFDict) || seen.has(node)) continue;
    seen.add(node);
    const entries = node.lookup(PDFName.of('Names'));
    if (entries instanceof PDFArray)
      for (let index = 1; index < entries.size(); index += 2) add(entries.lookup(index));
    const children = node.lookup(PDFName.of('Kids'));
    if (children instanceof PDFArray)
      for (const child of children.asArray()) pending.push(pdf.context.lookup(child));
  }
  const associated = (node: PDFDict) => {
    const files = node.lookup(PDFName.of('AF'));
    if (files instanceof PDFArray)
      for (const item of files.asArray()) add(pdf.context.lookup(item));
  };
  associated(pdf.catalog);
  for (const page of pdf.getPages()) {
    associated(page.node);
    for (const item of page.node.Annots()?.asArray() ?? []) {
      const annot = pdf.context.lookup(item);
      if (
        annot instanceof PDFDict &&
        annot.get(PDFName.of('Subtype')) === PDFName.of('FileAttachment')
      )
        add(annot.lookup(PDFName.of('FS')));
    }
  }
  return Array.from(found, ([stream, name]) => ({ stream, name }));
}

function archiveName(name: string, index: number): string {
  const clean = name
    .normalize('NFC')
    .split(/[\\/]/)
    .at(-1)!
    .replace(/[<>:"|?*\u202a-\u202e\u2066-\u2069]/g, '_')
    .split('')
    .map((char) => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 ? '_' : char;
    })
    .join('')
    .replace(/^[. ]+|[. ]+$/g, '')
    .slice(0, 140);
  return `${String(index + 1).padStart(3, '0')}-${clean || 'attachment'}`;
}

export async function extractPdfAttachments(input: Uint8Array, signal?: AbortSignal) {
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    throw new JobError('invalid-input', 'The PDF exceeds the 32 MiB input limit.');
  const pdf = await loadPdf(input);
  const pageCount = pdf.getPageCount();
  if (pageCount > MERGE_LIMITS.maxPages)
    throw new JobError('invalid-input', 'Choose a PDF with up to 1,000 pages.');
  const files = attachmentFiles(pdf);
  if (!files.length) throw new JobError('invalid-input', 'No embedded attachments were found.');
  if (files.length > MAX_FILES)
    throw new JobError('invalid-input', 'This tool extracts up to 100 attachments.');
  const entries: Record<string, Uint8Array> = Object.create(null);
  let available = MAX_BYTES;
  for (const [index, { stream, name }] of files.entries()) {
    signal?.throwIfAborted();
    const filter = stream.dict.lookup(PDFName.of('Filter'));
    const single = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
    const data = stream.getContents();
    let decoded: Uint8Array;
    if (!single) decoded = data;
    else if (single === PDFName.of('FlateDecode') && !stream.dict.has(PDFName.of('DecodeParms'))) {
      try {
        decoded = unzlibSync(data, { out: new Uint8Array(available + 1) });
      } catch {
        throw new JobError('invalid-input', 'An attachment could not be decoded.');
      }
    } else
      throw new JobError('invalid-input', 'An attachment uses an unsupported compression filter.');
    if (decoded.byteLength > available)
      throw new JobError('invalid-input', 'The extracted attachments exceed 16 MiB.');
    available -= decoded.byteLength;
    entries[archiveName(name, index)] = decoded.slice();
  }
  signal?.throwIfAborted();
  return { bytes: zipSync(entries, { level: 0 }), pageCount };
}
