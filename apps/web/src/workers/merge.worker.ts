import './network-lockdown';
import {
  JobError,
  isJobError,
  type JobErrorCode,
  type PdfSaveKind,
  type PdfSaveOptions,
  type RotateOptions,
  type SplitOptions,
} from '@kitolune/processing-core';
import {
  inspectPdf,
  mergePdfDocuments,
  rotatePdfDocument,
  savePdf,
  splitPdfDocument,
} from '@kitolune/pdf-engine';
import { MERGE_LIMITS } from '@kitolune/pdf-engine/limits';

interface WorkerScope {
  onmessage: ((event: MessageEvent) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
}

interface WorkerRequest {
  type?: string;
  jobId?: string;
  files?: ArrayBuffer[];
  options?: SplitOptions | RotateOptions | PdfSaveOptions;
}

const SAVE_KINDS: readonly PdfSaveKind[] = [
  'extract',
  'delete',
  'reorder',
  'reverse',
  'duplicate',
  'watermark',
  'number',
  'images',
];

function isSaveKind(type: string): type is PdfSaveKind {
  return (SAVE_KINDS as readonly string[]).includes(type);
}

const scope = globalThis as unknown as WorkerScope;
let active: { jobId: string; controller: AbortController } | null = null;

function failure(error: unknown): { code: JobErrorCode; safeMessage: string } {
  if (isJobError(error)) return { code: error.code, safeMessage: error.safeMessage };
  return { code: 'engine-error', safeMessage: 'The PDF action failed.' };
}

scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const data = event.data;
  if (!data || typeof data.jobId !== 'string' || typeof data.type !== 'string') return;
  if (data.type === 'cancel') {
    if (active?.jobId === data.jobId) active.controller.abort();
    return;
  }
  if (active) {
    scope.postMessage({
      type: 'error',
      jobId: data.jobId,
      code: 'engine-error',
      safeMessage: 'Another PDF action is still running.',
    });
    return;
  }
  const controller = new AbortController();
  active = { jobId: data.jobId, controller };
  void run(data.jobId, data.type, data.files ?? [], controller.signal, data.options).finally(() => {
    active = null;
  });
};

async function run(
  jobId: string,
  type: string,
  files: readonly ArrayBuffer[],
  signal: AbortSignal,
  options?: SplitOptions | RotateOptions | PdfSaveOptions,
): Promise<void> {
  try {
    if (
      !['inspect', 'merge', 'split', 'rotate', ...SAVE_KINDS].includes(type) ||
      !Array.isArray(files) ||
      files.length < 1 ||
      files.length > MERGE_LIMITS.maxFiles ||
      files.some(
        (file) => !(file instanceof ArrayBuffer) || file.byteLength > MERGE_LIMITS.maxFileBytes,
      ) ||
      files.reduce((sum, file) => sum + file.byteLength, 0) > MERGE_LIMITS.maxTotalBytes
    ) {
      throw new JobError('invalid-input', "The selected files exceed this build's input limits.");
    }
    const inputs = files.map((file) => new Uint8Array(file));
    if (type === 'inspect') {
      const items = [];
      for (const input of inputs) {
        if (signal.aborted) {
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

    if (isSaveKind(type)) {
      if (type === 'images' ? inputs.length < 1 : inputs.length !== 1)
        throw new JobError(
          'invalid-input',
          type === 'images' ? 'Choose one or more images.' : 'Choose one PDF.',
        );
      const handlers = {
        signal,
        onProgress(progress: { phase: string; completed: number; total: number }) {
          scope.postMessage({ type: 'progress', jobId, ...progress });
        },
      };
      const saved = await savePdf(type, inputs, options, handlers);
      const savedBytes = saved.bytes;
      const savedBuffer =
        savedBytes.buffer instanceof ArrayBuffer &&
        savedBytes.byteOffset === 0 &&
        savedBytes.byteLength === savedBytes.buffer.byteLength
          ? savedBytes.buffer
          : new Uint8Array(savedBytes).buffer;
      scope.postMessage(
        { type: 'result', jobId, buffer: savedBuffer, pageCount: saved.pageCount },
        [savedBuffer],
      );
      return;
    }

    if (type === 'split' && (inputs.length !== 1 || !options || !('mode' in options)))
      throw new JobError('invalid-input', 'Choose one PDF and a split mode.');
    if (
      type === 'rotate' &&
      (inputs.length !== 1 || !options || !('degrees' in options) || !('pages' in options))
    )
      throw new JobError('invalid-input', 'Choose one PDF and a clockwise turn.');
    if (type === 'merge' || type === 'split' || type === 'rotate') {
      const handlers = {
        signal,
        onProgress(progress: { phase: string; completed: number; total: number }) {
          scope.postMessage({ type: 'progress', jobId, ...progress });
        },
      };
      const splitResult =
        type === 'split' && options && 'mode' in options
          ? await splitPdfDocument(inputs[0]!, options, handlers)
          : null;
      const rotateResult =
        type === 'rotate' && options && 'degrees' in options
          ? await rotatePdfDocument(inputs[0]!, options, handlers)
          : null;
      const result = splitResult ?? rotateResult ?? (await mergePdfDocuments(inputs, handlers));
      const bytes = result.bytes;
      const buffer =
        bytes.buffer instanceof ArrayBuffer &&
        bytes.byteOffset === 0 &&
        bytes.byteLength === bytes.buffer.byteLength
          ? bytes.buffer
          : new Uint8Array(bytes).buffer;
      scope.postMessage(
        splitResult
          ? {
              type: 'split-result',
              jobId,
              buffer,
              pageCount: result.pageCount,
              outputCount: splitResult.outputCount,
              mime: splitResult.mime,
            }
          : { type: 'result', jobId, buffer, pageCount: result.pageCount },
        [buffer],
      );
    }
  } catch (error) {
    const problem = failure(error);
    scope.postMessage({
      type: 'error',
      jobId,
      code: problem.code,
      safeMessage: problem.safeMessage,
    });
  }
}
