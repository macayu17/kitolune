import { JobError, isJobError } from './errors';
import { createOutputUrl, type OutputHandle } from './output-url';
import { parseWorkerOutbound, type InspectOutcome, type JobPhase } from './protocol';

export interface WorkerMessageEvent {
  data: unknown;
}

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: WorkerMessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (event: WorkerMessageEvent) => void): void;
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

export function createMergeRunner(createWorker: () => WorkerLike): MergeRunner {
  let worker: WorkerLike | null = null;
  let activeJobId: string | null = null;

  const ensureWorker = () => {
    if (!worker) worker = createWorker();
    return worker;
  };

  const releaseWorker = () => {
    worker?.terminate();
    worker = null;
    activeJobId = null;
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
    if (signal.aborted) throw new JobError('cancelled', 'The action was cancelled.');
    if (activeJobId) throw new JobError('engine-error', 'Another PDF action is still running.');
    const jobId = crypto.randomUUID();
    activeJobId = jobId;
    const current = ensureWorker();
    let buffers: ArrayBuffer[];
    try {
      buffers = [];
      for (const file of files) {
        if (signal.aborted) throw new JobError('cancelled', 'The action was cancelled.');
        buffers.push(await file.arrayBuffer());
      }
    } catch (error) {
      activeJobId = null;
      throw isJobError(error)
        ? error
        : new JobError('engine-error', 'A selected file could not be read.');
    }

    return new Promise<T>((resolve, reject) => {
      let settled = false;

      const settle = (action: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (activeJobId === jobId) activeJobId = null;
        current.removeEventListener('message', handle);
        signal.removeEventListener('abort', abort);
        action();
      };
      const finish = (value: T) => {
        settle(() => resolve(value));
      };
      const fail = (error: JobError) => {
        settle(() => reject(error));
      };
      const abort = () => {
        if (settled || activeJobId !== jobId) return;
        try {
          current.postMessage({ type: 'cancel', jobId });
        } catch {
          // The worker may already be gone.
        }
        releaseWorker();
        settled = true;
        clearTimeout(timer);
        signal.removeEventListener('abort', abort);
        reject(new JobError('cancelled', 'The action was cancelled.'));
      };
      const handle = (event: WorkerMessageEvent) => {
        if (settled || activeJobId !== jobId) return;
        const message = parseWorkerOutbound(event.data);
        if (!message || message.jobId !== jobId) {
          if (message && message.jobId !== jobId) return;
          fail(new JobError('engine-error', 'The PDF worker returned a result this page could not read.'));
          return;
        }
        if (message.type === 'error') {
          fail(new JobError(message.code, message.safeMessage));
          return;
        }
        onMessage(message, finish, fail);
      };

      const timer = setTimeout(() => {
        if (settled) return;
        releaseWorker();
        settled = true;
        signal.removeEventListener('abort', abort);
        reject(new JobError('engine-error', 'The PDF action took too long and was stopped.'));
      }, JOB_TIMEOUT_MS);

      signal.addEventListener('abort', abort);
      current.addEventListener('message', handle);
      try {
        current.postMessage({ type, jobId, files: buffers }, buffers);
      } catch (error) {
        fail(
          isJobError(error)
            ? error
            : new JobError('engine-error', 'The PDF worker could not be started.'),
        );
      }
    });
  };

  return {
    inspect(files, signal) {
      return runJob('inspect', files, signal, (message, finish, fail) => {
        if (message.type === 'inspected') finish(message.items);
        else if (message.type !== 'progress') {
          fail(new JobError('engine-error', 'The PDF worker returned a result this page could not read.'));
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
        fail(new JobError('engine-error', 'The PDF worker returned a result this page could not read.'));
      });
    },
    dispose() {
      releaseWorker();
    },
  };
}
