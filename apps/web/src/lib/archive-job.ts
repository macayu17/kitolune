import { JobError, type WorkerLike, type WorkerMessageEvent } from '@kitolune/processing-core';
import { parseArchiveRequest, type ArchiveRequest, type ArchiveResult } from './archive-request';
import { ZIP_ENTRY_LIMIT, ZIP_EXPAND_LIMIT } from './file-tools';

export async function runArchiveJob(
  factory: (signal: AbortSignal) => Promise<WorkerLike>,
  request: ArchiveRequest,
  signal: AbortSignal,
): Promise<ArchiveResult> {
  if (signal.aborted) throw new JobError('cancelled', 'The action was cancelled.');
  const safe = parseArchiveRequest(request);
  const worker = await factory(signal);
  if (signal.aborted) {
    worker.terminate();
    throw new JobError('cancelled', 'The action was cancelled.');
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (result?: ArchiveResult, error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker.removeEventListener('message', receive);
      worker.removeEventListener('error', fail);
      worker.removeEventListener('messageerror', fail);
      worker.terminate();
      if (error) reject(error);
      else resolve(result!);
    };
    const cancel = () => finish(undefined, new JobError('cancelled', 'The action was cancelled.'));
    const fail = () => finish(undefined, new Error('Archive processing stopped. Try again.'));
    const receive = (event: WorkerMessageEvent) => {
      try {
        finish(readArchiveResult(event.data));
      } catch (error) {
        finish(
          undefined,
          error instanceof Error ? error : new Error('The archive could not be read.'),
        );
      }
    };
    const timer = setTimeout(
      () =>
        finish(
          undefined,
          new Error('Archive processing exceeded 30 seconds. Try fewer or smaller files.'),
        ),
      30_000,
    );
    signal.addEventListener('abort', cancel, { once: true });
    worker.addEventListener('message', receive);
    worker.addEventListener('error', fail);
    worker.addEventListener('messageerror', fail);
    try {
      worker.postMessage(safe);
    } catch {
      fail();
    }
  });
}

function readArchiveResult(value: unknown): ArchiveResult {
  if (!value || typeof value !== 'object') throw new Error('Invalid archive result.');
  const row = value as Partial<ArchiveResult> & { error?: unknown };
  if (typeof row.error === 'string') throw new Error(row.error.slice(0, 500));
  if (
    typeof row.note !== 'string' ||
    row.note.length > 262_144 ||
    !Array.isArray(row.files) ||
    row.files.length > ZIP_ENTRY_LIMIT
  )
    throw new Error('Invalid archive result.');
  let total = 0;
  for (const file of row.files) {
    if (
      !file ||
      typeof file.name !== 'string' ||
      !file.name ||
      file.name.length > 2048 ||
      /[\\/\0]/.test(file.name) ||
      typeof file.label !== 'string' ||
      file.label.length > 2048 ||
      !(file.buffer instanceof ArrayBuffer)
    )
      throw new Error('Invalid archive output file.');
    total += file.buffer.byteLength;
    // ZIP headers add a little overhead to the 64 MiB input bound.
    if (total > ZIP_EXPAND_LIMIT + 1024 * 1024)
      throw new Error('Archive output exceeds the size limit.');
  }
  return { note: row.note, files: row.files };
}
