import { degrees } from 'pdf-lib';
import { JobError, type RotateOptions } from '@kitolune/processing-core';
import { loadPdf, type MergeProgress } from './merge';
import { MERGE_LIMITS } from './limits';
import { invalidRotate, planPdfRotation, ROTATE_LIMITS } from './rotate-plan';

export async function rotatePdfDocument(
  input: Uint8Array,
  options: RotateOptions,
  handlers: {
    signal?: AbortSignal;
    onProgress?: (progress: MergeProgress) => void;
  } = {},
): Promise<{ bytes: Uint8Array; pageCount: number; rotatedCount: number }> {
  const cancelled = () => {
    if (handlers.signal?.aborted) throw new JobError('cancelled', 'Rotation cancelled.');
  };
  cancelled();
  if (input.byteLength > MERGE_LIMITS.maxFileBytes)
    invalidRotate('The PDF exceeds the 32 MiB input limit.');
  const source = await loadPdf(input);
  const pages = planPdfRotation(source.getPageCount(), options);
  cancelled();
  handlers.onProgress?.({ phase: 'processing', completed: 0, total: pages.length });
  for (const index of pages) {
    cancelled();
    const page = source.getPage(index);
    const angle = (((page.getRotation().angle + options.degrees) % 360) + 360) % 360;
    page.setRotation(degrees(angle));
  }
  cancelled();
  handlers.onProgress?.({ phase: 'writing', completed: pages.length, total: pages.length });
  const bytes = await source.save();
  if (bytes.byteLength > ROTATE_LIMITS.maxOutputBytes)
    invalidRotate('The rotated PDF exceeds 64 MiB.');
  cancelled();
  return { bytes, pageCount: source.getPageCount(), rotatedCount: pages.length };
}
