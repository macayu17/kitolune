import { PDFArray, PDFBool, PDFDict, PDFName, PDFNumber, PDFStream } from 'pdf-lib';
import { JobError } from '@kitolune/processing-core';
import { MERGE_LIMITS } from './limits';
import { loadPdf } from './merge';
import { attachmentFiles } from './pdf-attachments';

function nameOf(value: unknown) {
  return value instanceof PDFName ? value.decodeText() : undefined;
}

export async function reportPdfStructure(input: Uint8Array): Promise<string> {
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    throw new JobError('invalid-input', 'The PDF exceeds the 32 MiB input limit.');
  const prefix = new TextDecoder('latin1').decode(input.subarray(0, 4096));
  const header = /%PDF-(\d+\.\d+)/.exec(prefix)?.[1] ?? 'Unknown';
  const rows = [`PDF header version: ${header}`];
  let pdf;
  try {
    pdf = await loadPdf(input);
  } catch (error) {
    if (error instanceof JobError && error.code === 'encrypted')
      return [...rows, 'Encryption: present', 'Document details require an unlocked PDF.'].join(
        '\n',
      );
    throw error;
  }
  const pages = pdf.getPages();
  if (pages.length > MERGE_LIMITS.maxPages)
    throw new JobError('invalid-input', 'Choose a PDF with up to 1,000 pages.');
  const version = nameOf(pdf.catalog.lookup(PDFName.of('Version')));
  if (version) rows.push(`Catalog version: ${version}`);
  const objects = pdf.context.enumerateIndirectObjects();
  const firstReference = /(?:^|[\r\n])\s*(\d+)\s+(\d+)\s+obj\b/.exec(prefix);
  const first = objects.find(
    ([ref]) =>
      firstReference &&
      ref.objectNumber === Number(firstReference[1]) &&
      ref.generationNumber === Number(firstReference[2]),
  )?.[1];
  const linearized = first instanceof PDFDict ? first.lookup(PDFName.of('Linearized')) : undefined;
  const markInfo = pdf.catalog.lookup(PDFName.of('MarkInfo'));
  const tagged =
    markInfo instanceof PDFDict && markInfo.lookup(PDFName.of('Marked')) === PDFBool.True;
  rows.push(
    'Encryption: absent',
    `Tags declared: ${tagged ? 'yes' : 'no'}`,
    `Fast web view marker: ${linearized instanceof PDFNumber && linearized.asNumber() > 0 ? 'present' : 'absent'}`,
    `Pages: ${pages.length}`,
    `Embedded file entries: ${attachmentFiles(pdf).length}`,
  );
  const fonts = new Map<string, boolean>();
  const colors = new Map<string, number>();
  const annotations = new Map<string, number>();
  const definitions = new Set<unknown>();
  const bump = (counts: Map<string, number>, label: string) =>
    counts.set(label, (counts.get(label) ?? 0) + 1);
  for (const [, object] of objects) {
    const dict = object instanceof PDFStream ? object.dict : object;
    if (!(dict instanceof PDFDict)) continue;
    if (nameOf(dict.get(PDFName.of('Type'))) === 'Font') {
      const label = nameOf(dict.get(PDFName.of('BaseFont')));
      const desc = dict.lookup(PDFName.of('FontDescriptor'));
      if (label)
        fonts.set(
          label,
          fonts.get(label) ||
            (desc instanceof PDFDict &&
              ['FontFile', 'FontFile2', 'FontFile3'].some((key) => desc.has(PDFName.of(key)))),
        );
    }
    if (object instanceof PDFStream && nameOf(dict.get(PDFName.of('Subtype'))) === 'Image') {
      const color = dict.lookup(PDFName.of('ColorSpace'));
      const label = nameOf(color instanceof PDFArray ? color.lookup(0) : color);
      bump(colors, label ?? 'Unspecified or image mask');
    }
  }
  for (const page of pages) {
    const entries = page.node.Annots();
    for (const item of entries?.asArray() ?? []) {
      const annot = pdf.context.lookup(item);
      if (!(annot instanceof PDFDict) || definitions.has(annot)) continue;
      definitions.add(annot);
      bump(annotations, nameOf(annot.get(PDFName.of('Subtype'))) ?? 'Unspecified');
    }
  }
  const counts = (items: Map<string, number>) =>
    Array.from(items)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, count]) => `${label}: ${count}`);
  return [
    ...rows,
    '',
    'Font names',
    ...(fonts.size
      ? [...fonts]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([label, embedded]) => `${label}${embedded ? ' (embedded)' : ''}`)
      : ['None found']),
    '',
    'Image color spaces',
    ...(colors.size ? counts(colors) : ['None found']),
    '',
    'Page annotation types',
    ...(annotations.size ? counts(annotations) : ['None found']),
    '',
    'Tags and fast web view are reported as declarations. Color counts cover image objects with their own declared color space.',
  ].join('\n');
}
