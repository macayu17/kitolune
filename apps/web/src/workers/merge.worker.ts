import './network-lockdown';
import { isJobError, type JobErrorCode } from '@kitolune/processing-core';
import { inspectPdf, mergePdfDocuments } from '@kitolune/pdf-engine';

interface WorkerScope {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
}

interface WorkerRequest {
  type?: string;
  jobId?: string;
  files?: ArrayBuffer[];
}

const scope = globalThis as unknown as WorkerScope;
let cancelledJobId: string | null = null;

function failure(error: unknown): { code: JobErrorCode; safeMessage: string } {
  if (isJobError(error)) return { code: error.code, safeMessage: error.safeMessage };
  return { code: 'engine-error', safeMessage: 'The PDF action failed.' };
}

function cancellationSignal(jobId: string): AbortSignal {
  return {
    get aborted() {
      return cancelledJobId === jobId;
    },
  } as AbortSignal;
}

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (!data || typeof data.jobId !== 'string' || typeof data.type !== 'string') return;
  if (data.type === 'cancel') {
    cancelledJobId = data.jobId;
    return;
  }
  void run(data.jobId, data.type, data.files ?? []);
};

async function run(jobId: string, type: string, files: readonly ArrayBuffer[]): Promise<void> {
  try {
    const inputs = files.map((file) => new Uint8Array(file));
    if (type === 'inspect') {
      const items = [];
      for (const input of inputs) {
        if (cancelledJobId === jobId) {
          scope.postMessage({
            type: 'error',
            jobId,
            code: 'cancelled',
            safeMessage: 'The action was cancelled.',
          });
          return;
        }
        try {
          const inspected = await inspectPdf(input);
          items.push({ ok: true, pageCount: inspected.pageCount });
        } catch (error) {
          const problem = failure(error);
          items.push({ ok: false, code: problem.code, safeMessage: problem.safeMessage });
        }
      }
      scope.postMessage({ type: 'inspected', jobId, items });
      return;
    }

    if (type === 'merge') {
      const result = await mergePdfDocuments(inputs, {
        signal: cancellationSignal(jobId),
        onProgress(progress) {
          scope.postMessage({ type: 'progress', jobId, ...progress });
        },
      });
      const copy = new Uint8Array(result.bytes);
      scope.postMessage(
        { type: 'result', jobId, buffer: copy.buffer, pageCount: result.pageCount },
        [copy.buffer],
      );
    }
  } catch (error) {
    const problem = failure(error);
    scope.postMessage({ type: 'error', jobId, code: problem.code, safeMessage: problem.safeMessage });
  }
}
