import { JobError, isJobError } from '@kitolune/processing-core';
import { EncryptedPDFError, PDFDocument } from 'pdf-lib';
import { MERGE_LIMITS } from './limits';
import { isPdfBytes } from './signature';

export interface MergeProgress {
  phase: 'validating' | 'processing' | 'writing';
  completed: number;
  total: number;
}

export interface MergeSource {
  bytes: Uint8Array;
}

function assertWithinLimits(inputs: readonly Uint8Array[]): void {
  if (inputs.length < 2) throw new JobError('invalid-input', 'Choose at least two PDF files.');
  if (inputs.length > MERGE_LIMITS.maxFiles) {
    throw new JobError(
      'invalid-input',
      `Merge accepts up to ${MERGE_LIMITS.maxFiles} files in this build.`,
    );
  }
  let total = 0;
  for (const input of inputs) {
    if (input.byteLength > MERGE_LIMITS.maxFileBytes) {
      throw new JobError(
        'invalid-input',
        'A file is larger than the 32 MB per-file limit tested for this build.',
      );
    }
    total += input.byteLength;
  }
  if (total > MERGE_LIMITS.maxTotalBytes) {
    throw new JobError(
      'invalid-input',
      'Those files together exceed the 64 MB total limit tested for this build.',
    );
  }
}

// pdf-lib 1.17.1 is compiled to ES5, so its EncryptedPDFError arrives as a plain
// Error without the subclass prototype or name; only the message identifies it.
function isEncryptedError(error: unknown): boolean {
  if (error instanceof EncryptedPDFError) return true;
  return error instanceof Error && /`PDFDocument\.load` is encrypted/.test(error.message);
}

export async function loadPdf(input: Uint8Array): Promise<PDFDocument> {
  if (!isPdfBytes(input)) throw new JobError('invalid-input', 'A file is not a PDF.');
  try {
    const document = await PDFDocument.load(input, { ignoreEncryption: false });
    document.getPageCount();
    return document;
  } catch (error) {
    if (isEncryptedError(error)) {
      throw new JobError('encrypted', 'A PDF is encrypted. Unlock is not available in this build.');
    }
    if (isJobError(error)) throw error;
    throw new JobError('invalid-input', 'A PDF could not be read. It may be corrupt.');
  }
}

export async function inspectPdf(input: Uint8Array): Promise<{ pageCount: number }> {
  if (input.byteLength > MERGE_LIMITS.maxFileBytes) {
    throw new JobError(
      'invalid-input',
      'A file is larger than the 32 MB per-file limit tested for this build.',
    );
  }
  const document = await loadPdf(input);
  const pageCount = document.getPageCount();
  if (pageCount < 1) throw new JobError('invalid-input', 'A PDF has no pages.');
  if (pageCount > MERGE_LIMITS.maxPages)
    throw new JobError('invalid-input', 'This build accepts at most 1,000 pages.');
  return { pageCount };
}

export async function mergePdfDocuments(
  inputs: readonly Uint8Array[],
  options: {
    signal?: AbortSignal;
    onProgress?: (progress: MergeProgress) => void;
  } = {},
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (options.signal?.aborted) throw new JobError('cancelled', 'Merge cancelled.');
  assertWithinLimits(inputs);
  const output = await PDFDocument.create();
  let pageCount = 0;
  for (let index = 0; index < inputs.length; index += 1) {
    if (options.signal?.aborted) throw new JobError('cancelled', 'Merge cancelled.');
    const input = inputs[index];
    if (!input) throw new JobError('invalid-input', 'A selected file was missing.');
    options.onProgress?.({ phase: 'validating', completed: index, total: inputs.length });
    const source = await loadPdf(input);
    const indices = source.getPageIndices();
    pageCount += indices.length;
    if (pageCount > MERGE_LIMITS.maxPages) {
      throw new JobError(
        'invalid-input',
        `Merge stops above ${MERGE_LIMITS.maxPages} pages in this build.`,
      );
    }
    if (indices.length < 1) throw new JobError('invalid-input', 'A PDF has no pages.');
    options.onProgress?.({ phase: 'processing', completed: index, total: inputs.length });
    const copied = await output.copyPages(source, indices);
    for (const page of copied) output.addPage(page);
  }
  if (options.signal?.aborted) throw new JobError('cancelled', 'Merge cancelled.');
  options.onProgress?.({ phase: 'writing', completed: inputs.length, total: inputs.length });
  const bytes = await output.save();
  return { bytes, pageCount: output.getPageCount() };
}
