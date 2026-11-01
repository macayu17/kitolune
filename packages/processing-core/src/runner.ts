import { JobError, isJobError } from './errors';
import { createOutputUrl, type OutputHandle } from './output-url';
import { parseWorkerOutbound, type InspectOutcome, type JobPhase } from './protocol';

export interface WorkerMessageEvent {
  data: unknown;
}

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(
    type: 'message' | 'error' | 'messageerror',
    listener: (event: WorkerMessageEvent) => void,
  ): void;
  removeEventListener(
    type: 'message' | 'error' | 'messageerror',
    listener: (event: WorkerMessageEvent) => void,
  ): void;
  terminate(): void;
}

export interface MergeRunHandlers {
  signal: AbortSignal;
  onProgress: (update: { phase: JobPhase; completed?: number; total?: number }) => void;
}

export interface MergeRunResult extends OutputHandle {
  blob: Blob;
  pageCount: number;
  byteLength: number;
  suggestedName: string;
}

export interface MergeRunner {
  inspect(files: readonly File[], signal: AbortSignal): Promise<InspectOutcome[]>;
  merge(files: readonly File[], handlers: MergeRunHandlers): Promise<MergeRunResult>;
  dispose(): void;
}

const SUGGESTED_NAME = 'kitolune-merged.pdf';
const JOB_TIMEOUT_MS = 120_000;

export function createMergeRunner(
  createWorker: (signal: AbortSignal) => WorkerLike | Promise<WorkerLike>,
): MergeRunner {
  let worker: WorkerLike | null = null;
  let cancelActive: (() => void) | null = null;
  let disposed = false;

  const releaseWorker = () => {
    worker?.terminate();
    worker = null;
  };

  const runJob = async <T>(
    type: 'inspect' | 'merge',
    files: readonly File[],
    signal: AbortSignal,
    onMessage: (
      message: NonNullable<ReturnType<typeof parseWorkerOutbound>>,
      finish: (value: T) => void,
      fail: (error: JobError) => void,
    ) => void,
  ): Promise<T> => {
    if (disposed) throw new JobError('cancelled', 'This PDF session is closed.');
    if (signal.aborted) throw new JobError('cancelled', 'The action was cancelled.');
    if (cancelActive) throw new JobError('engine-error', 'Another PDF action is still running.');
    const jobId = crypto.randomUUID();
    return new Promise<T>((resolve, reject) => {
      let settled = false;
      let current: WorkerLike | null = null;

      const settle = (action: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cancelActive = null;
        current?.removeEventListener('message', handle);
        current?.removeEventListener('error', crashed);
        current?.removeEventListener('messageerror', crashed);
        signal.removeEventListener('abort', abort);
        releaseWorker();
        action();
      };
      const finish = (value: T) => {
        settle(() => resolve(value));
      };
      const fail = (error: JobError) => {
        settle(() => reject(error));
      };
      const abort = () => {
        fail(new JobError('cancelled', 'The action was cancelled.'));
      };
      const crashed = () =>
        fail(new JobError('engine-error', 'The PDF worker stopped. Try fewer or smaller files.'));
      const handle = (event: WorkerMessageEvent) => {
        if (settled) return;
        const message = parseWorkerOutbound(event.data);
        if (!message || message.jobId !== jobId) {
          if (message && message.jobId !== jobId) return;
          fail(
            new JobError(
              'engine-error',
              'The PDF worker returned a result this page could not read.',
            ),
          );
          return;
        }
        if (message.type === 'error') {
          fail(new JobError(message.code, message.safeMessage));
          return;
        }
        try {
          onMessage(message, finish, fail);
        } catch {
          fail(new JobError('engine-error', 'The PDF result could not be prepared.'));
        }
      };

      const timer = setTimeout(() => {
        fail(new JobError('engine-error', 'The PDF action took too long and was stopped.'));
      }, JOB_TIMEOUT_MS);

      signal.addEventListener('abort', abort);
      cancelActive = abort;
      // Install cancellation before reading files: File.arrayBuffer() cannot itself be aborted.
      void (async () => {
        const created = await createWorker(signal);
        if (settled) {
          created.terminate();
          return;
        }
        current = created;
        worker = created;
        current.addEventListener('message', handle);
        current.addEventListener('error', crashed);
        current.addEventListener('messageerror', crashed);
        const buffers: ArrayBuffer[] = [];
        for (const file of files) {
          if (settled) return;
          buffers.push(await file.arrayBuffer());
        }
        if (!settled) current.postMessage({ type, jobId, files: buffers }, buffers);
      })().catch((error: unknown) => {
        fail(
          isJobError(error)
            ? error
            : new JobError('engine-error', 'A selected file could not be read.'),
        );
      });
    });
  };

  return {
    inspect(files, signal) {
      return runJob('inspect', files, signal, (message, finish, fail) => {
        if (message.type === 'inspected') finish(message.items);
        else if (message.type !== 'progress') {
          fail(
            new JobError(
              'engine-error',
              'The PDF worker returned a result this page could not read.',
            ),
          );
        }
      });
    },
    merge(files, handlers) {
      handlers.onProgress({ phase: 'queued' });
      return runJob('merge', files, handlers.signal, (message, finish, fail) => {
        if (message.type === 'progress') {
          handlers.onProgress({
            phase: message.phase,
            completed: message.completed,
            total: message.total,
          });
          return;
        }
        if (message.type === 'result') {
          const bytes = new Uint8Array(message.buffer);
          const blob = new Blob([bytes], { type: 'application/pdf' });
          const handle = createOutputUrl(blob);
          handlers.onProgress({
            phase: 'done',
            completed: message.pageCount,
            total: message.pageCount,
          });
          finish({
            ...handle,
            blob,
            pageCount: message.pageCount,
            byteLength: message.buffer.byteLength,
            suggestedName: SUGGESTED_NAME,
          });
          return;
        }
        fail(
          new JobError(
            'engine-error',
            'The PDF worker returned a result this page could not read.',
          ),
        );
      });
    },
    dispose() {
      disposed = true;
      cancelActive?.();
      releaseWorker();
    },
  };
}
