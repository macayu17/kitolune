import './network-lockdown';
import { extractEmbeddedPdfImages } from './pdf-images';
import {
  JobError,
  isJobError,
  type JobErrorCode,
  type PdfSaveKind,
  type PdfSaveOptions,
  type ReportKind,
  type RotateOptions,
  type SizeSplitOptions,
  type SplitOptions,
} from '@kitolune/processing-core';
import {
  addOcrTextLayer,
  editMore,
  extractPdfAttachments,
  inspectPdf,
  mergePdfDocuments,
  reportPdf,
  rotatePdfDocument,
  savePdf,
  splitPdfBySize,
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
  options?: SplitOptions | RotateOptions | PdfSaveOptions | SizeSplitOptions;
}

const REPORT_KINDS: readonly ReportKind[] = [
  'meta',
  'sizes',
  'fonts',
  'outline',
  'storage',
  'structure',
  'info-fields',
];
const MORE_KINDS = [
  'margin',
  'booklet',
  'mix',
  'sign',
  'flatten',
  'insert',
  'repack',
  'repair',
  'props',
  'invoice',
] as const;

const SAVE_KINDS: readonly PdfSaveKind[] = [
  'extract',
  'delete',
  'reorder',
  'organize',
  'reverse',
  'duplicate',
  'watermark',
  'number',
  'images',
  'crop',
  'resize',
  'flip',
  'half',
  'nup',
  'header',
  'bates',
  'text',
  'margin',
  'booklet',
  'mix',
  'sign',
  'flatten',
  'insert',
  'repack',
  'repair',
  'props',
  'invoice',
  'ocr-layer',
  'attachments',
  'embedded-images',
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
  options?: SplitOptions | RotateOptions | PdfSaveOptions | SizeSplitOptions,
): Promise<void> {
  try {
    const textOnly = type === 'text' || type === 'invoice';
    if (
      !['inspect', 'merge', 'split', 'rotate', 'sized', ...REPORT_KINDS, ...SAVE_KINDS].includes(
        type,
      ) ||
      !Array.isArray(files) ||
      files.length > MERGE_LIMITS.maxFiles ||
      (textOnly ? files.length !== 0 : files.length < 1) ||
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

    const handlers = {
      signal,
      onProgress(progress: { phase: string; completed: number; total: number }) {
        scope.postMessage({ type: 'progress', jobId, ...progress });
      },
    };

    if ((REPORT_KINDS as readonly string[]).includes(type)) {
      if (inputs.length !== 1) throw new JobError('invalid-input', 'Choose one PDF.');
      const text = await reportPdf(type as ReportKind, inputs[0]!);
      scope.postMessage({ type: 'report', jobId, text });
      return;
    }

    if (type === 'sized') {
      const maxKiB = options && 'maxKiB' in options ? options.maxKiB : undefined;
      if (typeof maxKiB !== 'number') throw new JobError('invalid-input', 'Choose a part size.');
      const sized = await splitPdfBySize(inputs[0]!, maxKiB, handlers);
      const sizedBytes = sized.bytes;
      const sizedBuffer =
        sizedBytes.buffer instanceof ArrayBuffer &&
        sizedBytes.byteOffset === 0 &&
        sizedBytes.byteLength === sizedBytes.buffer.byteLength
          ? sizedBytes.buffer
          : new Uint8Array(sizedBytes).buffer;
      scope.postMessage(
        {
          type: 'split-result',
          jobId,
          buffer: sizedBuffer,
          pageCount: sized.pageCount,
          outputCount: sized.outputCount,
          mime: sized.mime,
        },
        [sizedBuffer],
      );
      return;
    }

    if (type === 'attachments' || type === 'embedded-images') {
      if (inputs.length !== 1) throw new JobError('invalid-input', 'Choose one PDF.');
      const result =
        type === 'attachments'
          ? await extractPdfAttachments(inputs[0]!, signal)
          : await extractEmbeddedPdfImages(inputs[0]!, signal);
      const buffer = Uint8Array.from(result.bytes).buffer;
      scope.postMessage({ type: 'result', jobId, buffer, pageCount: result.pageCount }, [buffer]);
      return;
    }

    if (type === 'ocr-layer') {
      if (inputs.length !== 1) throw new JobError('invalid-input', 'Choose one PDF.');
      const layered = await addOcrTextLayer(inputs[0]!, options, handlers);
      const layeredBuffer = new Uint8Array(layered.bytes).buffer;
      scope.postMessage(
        { type: 'result', jobId, buffer: layeredBuffer, pageCount: layered.pageCount },
        [layeredBuffer],
      );
      return;
    }

    if ((MORE_KINDS as readonly string[]).includes(type)) {
      if (
        type === 'invoice'
          ? inputs.length !== 0
          : type === 'mix'
            ? inputs.length !== 2
            : inputs.length !== 1
      )
        throw new JobError(
          'invalid-input',
          type === 'invoice'
            ? 'An invoice does not take a file.'
            : type === 'mix'
              ? 'Choose two PDFs.'
              : 'Choose one PDF.',
        );
      const saved = await editMore(type as (typeof MORE_KINDS)[number], inputs, options, handlers);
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

    if (isSaveKind(type)) {
      if (
        type === 'text'
          ? inputs.length !== 0
          : type === 'images'
            ? inputs.length < 1
            : inputs.length !== 1
      )
        throw new JobError(
          'invalid-input',
          type === 'text'
            ? 'Text to PDF does not take a file.'
            : type === 'images'
              ? 'Choose one or more images.'
              : 'Choose one PDF.',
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
        type === 'split' &&
        options &&
        'mode' in options &&
        (options.mode === 'ranges' || options.mode === 'pages' || options.mode === 'every')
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
