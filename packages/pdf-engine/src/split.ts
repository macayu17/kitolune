import { PDFDocument } from 'pdf-lib';
import { zipSync } from 'fflate';
import { JobError, type SplitOptions } from '@kitolune/processing-core';
import { loadPdf, type MergeProgress } from './merge';
import { MERGE_LIMITS } from './limits';
import { planPdfSplit, SPLIT_LIMITS, invalidSplit } from './split-plan';

export async function splitPdfDocument(
  input: Uint8Array,
  options: SplitOptions,
  handlers: {
    signal?: AbortSignal;
    onProgress?: (progress: MergeProgress) => void;
  } = {},
): Promise<{
  bytes: Uint8Array;
  mime: 'application/pdf' | 'application/zip';
  pageCount: number;
  outputCount: number;
}> {
  const cancelled = () => {
    if (handlers.signal?.aborted) throw new JobError('cancelled', 'Split cancelled.');
  };
  cancelled();
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    invalidSplit('The PDF exceeds the 32 MiB input limit.');
  const source = await loadPdf(input);
  const groups = planPdfSplit(source.getPageCount(), options);
  const files: Record<string, Uint8Array> = {};
  let totalBytes = 0;
  let pageCount = 0;
  for (let index = 0; index < groups.length; index++) {
    cancelled();
    handlers.onProgress?.({ phase: 'processing', completed: index, total: groups.length });
    cancelled();
    const pages = groups[index]!;
    const output = await PDFDocument.create();
    const copied = await output.copyPages(source, pages);
    for (const page of copied) output.addPage(page);
    cancelled();
    const bytes = await output.save();
    totalBytes += bytes.byteLength;
    if (totalBytes > SPLIT_LIMITS.maxOutputBytes)
      invalidSplit('The split outputs exceed 64 MiB. Choose fewer ranges.');
    pageCount += pages.length;
    files[
      `part-${String(index + 1).padStart(3, '0')}-pages-${pages[0]! + 1}-${pages.at(-1)! + 1}.pdf`
    ] = bytes;
  }
  cancelled();
  handlers.onProgress?.({ phase: 'writing', completed: groups.length, total: groups.length });
  cancelled();
  const bytes = groups.length === 1 ? Object.values(files)[0]! : zipSync(files, { level: 0 });
  cancelled();
  return {
    bytes,
    mime: groups.length === 1 ? 'application/pdf' : 'application/zip',
    pageCount,
    outputCount: groups.length,
  };
}
