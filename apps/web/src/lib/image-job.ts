import { JobError, type WorkerLike, type WorkerMessageEvent } from '@kitolune/processing-core';
import { IMAGE_COUNT_LIMIT, assertImageCount, assertImageFile } from './image-guard';
import type { ImageRequest, ImageResult, ImageShot } from './image-render';
import type { ScreenshotRequest } from './screenshot-render';
import type { SignatureRequest } from './signature-extraction';
import { parseScreenshotAnalysis } from './screenshot-analysis';

export async function runImageJob(
  factory: (signal: AbortSignal) => Promise<WorkerLike>,
  request: ImageRequest | ScreenshotRequest | SignatureRequest,
  signal: AbortSignal,
): Promise<ImageResult> {
  if (signal.aborted) throw new JobError('cancelled', 'The action was cancelled.');
  assertImageCount(request.files.length);
  for (const file of request.files) assertImageFile(file.buffer.byteLength);
  const worker = await factory(signal);
  if (signal.aborted) {
    worker.terminate();
    throw new JobError('cancelled', 'The action was cancelled.');
  }
  return new Promise<ImageResult>((resolve, reject) => {
    let settled = false;
    const finish = (result?: ImageResult, error?: Error) => {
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
    const fail = () => finish(undefined, new Error('Image processing stopped. Try again.'));
    const receive = (event: WorkerMessageEvent) => {
      try {
        finish(readResult(event.data));
      } catch (error) {
        finish(
          undefined,
          error instanceof Error ? error : new Error('The image could not be prepared.'),
        );
      }
    };
    const timer = setTimeout(
      () =>
        finish(undefined, new Error('Image processing exceeded 30 seconds. Try a smaller image.')),
      30_000,
    );
    signal.addEventListener('abort', cancel, { once: true });
    worker.addEventListener('message', receive);
    worker.addEventListener('error', fail);
    worker.addEventListener('messageerror', fail);
    try {
      worker.postMessage(
        request,
        request.files.map((file) => file.buffer),
      );
    } catch {
      fail();
    }
  });
}

function readResult(value: unknown): ImageResult {
  if (!value || typeof value !== 'object') throw new Error('The image could not be prepared.');
  const row = value as {
    note?: unknown;
    shots?: unknown;
    zip?: unknown;
    error?: unknown;
    analysis?: unknown;
    thumbnail?: unknown;
  };
  if (typeof row.error === 'string') throw new Error(row.error);
  if (
    typeof row.note !== 'string' ||
    !Array.isArray(row.shots) ||
    row.shots.length > IMAGE_COUNT_LIMIT
  ) {
    throw new Error('The image could not be prepared.');
  }
  return {
    note: row.note,
    shots: row.shots.map(readShot),
    zip: row.zip === undefined ? undefined : readShot(row.zip),
    ...(row.analysis === undefined ? {} : { analysis: parseScreenshotAnalysis(row.analysis) }),
    ...(row.thumbnail === undefined ? {} : { thumbnail: readThumbnail(row.thumbnail) }),
  };
}

function readThumbnail(value: unknown): ImageShot {
  const shot = readShot(value);
  const bytes = new Uint8Array(shot.buffer);
  if (
    shot.type !== 'image/png' ||
    bytes.length < 24 ||
    bytes.length > 128 * 1024 ||
    ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)
  )
    throw new Error('Invalid screenshot thumbnail.');
  const view = new DataView(shot.buffer),
    width = view.getUint32(16),
    height = view.getUint32(20);
  if (!width || !height || width > 128 || height > 128)
    throw new Error('Invalid screenshot thumbnail.');
  return shot;
}

function readShot(value: unknown): ImageShot {
  if (!value || typeof value !== 'object') throw new Error('The image could not be prepared.');
  const shot = value as { name?: unknown; type?: unknown; buffer?: unknown };
  if (
    typeof shot.name !== 'string' ||
    shot.name.length > 180 ||
    typeof shot.type !== 'string' ||
    shot.type.length > 80 ||
    !(shot.buffer instanceof ArrayBuffer)
  ) {
    throw new Error('The image could not be prepared.');
  }
  return { name: shot.name, type: shot.type, buffer: shot.buffer };
}
