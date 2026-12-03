import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import { expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { extractPdfAttachments } from './pdf-attachments';

it('extracts document and annotation attachments without writing duplicate streams', async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  await pdf.attach(new Uint8Array([8, 7]), '../../report.bin');
  await pdf.flush();
  const original = pdf.context
    .enumerateIndirectObjects()
    .find(
      ([, value]) =>
        value instanceof PDFDict && value.get(PDFName.of('Type')) === PDFName.of('Filespec'),
    );
  expect(original).toBeDefined();
  const annot = pdf.context.obj({ Subtype: 'FileAttachment', FS: original![0] });
  page.node.set(PDFName.of('Annots'), pdf.context.obj([pdf.context.register(annot)]));
  const files = unzipSync((await extractPdfAttachments(await pdf.save())).bytes);
  expect(Object.keys(files)).toEqual(['001-report.bin']);
  expect([...files['001-report.bin']!]).toEqual([8, 7]);
});

it('rejects attachments that expand beyond the decoded byte limit', async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  await pdf.attach(new Uint8Array(16 * 1024 * 1024 + 1), 'large.bin');
  await expect(extractPdfAttachments(await pdf.save())).rejects.toThrow('exceed 16 MiB');
});
