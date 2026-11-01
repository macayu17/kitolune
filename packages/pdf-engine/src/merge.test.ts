import { createRequire } from 'node:module';
import path from 'node:path';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { JobError } from '@kitolune/processing-core';
import { corruptPdf, createEncryptedMarkerPdf, createTextPdf } from '@kitolune/testing-fixtures';
import { inspectPdf, mergePdfDocuments } from './merge';

const require = createRequire(import.meta.url);
const standardFontDataUrl = `${path
  .join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')
  .split(path.sep)
  .join('/')}/`;

async function pageTexts(bytes: Uint8Array): Promise<string[]> {
  const task = getDocument({
    data: new Uint8Array(bytes),
    standardFontDataUrl,
    useSystemFonts: false,
  });
  const document = await task.promise;
  const texts: string[] = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const content = await (await document.getPage(number)).getTextContent();
    texts.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .trim(),
    );
  }
  await task.destroy();
  return texts;
}

async function expectJobError(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(JobError);
  expect((error as JobError).code).toBe(code);
}

describe('mergePdfDocuments', () => {
  it('keeps every page in the chosen order, verified by an independent parser', async () => {
    const first = await createTextPdf(['ALPHA-1', 'ALPHA-2']);
    const second = await createTextPdf(['BRAVO-1']);
    const merged = await mergePdfDocuments([second, first]);
    expect(merged.pageCount).toBe(3);
    expect(await pageTexts(merged.bytes)).toEqual(['BRAVO-1', 'ALPHA-1', 'ALPHA-2']);
  });

  it('does not modify the input buffers', async () => {
    const first = await createTextPdf(['ONE']);
    const second = await createTextPdf(['TWO']);
    const before = [first.slice(), second.slice()];
    await mergePdfDocuments([first, second]);
    expect(first).toEqual(before[0]);
    expect(second).toEqual(before[1]);
  });

  it('refuses encrypted input instead of ignoring encryption', async () => {
    const plain = await createTextPdf(['PLAIN']);
    await expectJobError(mergePdfDocuments([plain, createEncryptedMarkerPdf()]), 'encrypted');
    await expectJobError(inspectPdf(createEncryptedMarkerPdf()), 'encrypted');
  });

  it('rejects files without a PDF signature and corrupt PDFs with safe errors', async () => {
    const plain = await createTextPdf(['PLAIN']);
    await expectJobError(
      mergePdfDocuments([plain, new TextEncoder().encode('not a pdf')]),
      'invalid-input',
    );
    const broken = corruptPdf(plain).slice(0, 120);
    await expectJobError(inspectPdf(broken), 'invalid-input');
  });

  it('needs at least two files and honours cancellation', async () => {
    const plain = await createTextPdf(['PLAIN']);
    await expectJobError(mergePdfDocuments([plain]), 'invalid-input');
    const controller = new AbortController();
    controller.abort();
    await expectJobError(
      mergePdfDocuments([plain, plain], { signal: controller.signal }),
      'cancelled',
    );
  });

  it('rejects empty documents, excessive pages and file limits before exporting', async () => {
    const empty = await PDFDocument.create();
    await expectJobError(inspectPdf(await empty.save({ addDefaultPage: false })), 'invalid-input');
    for (let index = 0; index < 1001; index++) empty.addPage([72, 72]);
    await expectJobError(inspectPdf(await empty.save()), 'invalid-input');
    const small = await createTextPdf(['BOUNDARY']);
    await expectJobError(
      mergePdfDocuments(Array.from({ length: 21 }, () => small)),
      'invalid-input',
    );
    await expect(mergePdfDocuments([small, new Uint8Array(32 * 1024 * 1024 + 1)])).rejects.toThrow(
      'per-file limit',
    );
    const buffer = new Uint8Array(23 * 1024 * 1024);
    await expect(mergePdfDocuments([buffer, buffer, buffer])).rejects.toThrow('total limit');
  });
});
