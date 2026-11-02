import { z } from 'zod';
import { JOB_ERROR_CODES, type JobErrorCode } from './errors';

// Strict CSP blocks Zod's dynamic-code capability probe as well as compilation.
z.config({ jitless: true });

export const jobPhases = [
  'queued',
  'loading-engine',
  'validating',
  'processing',
  'writing',
  'done',
  'cancelled',
  'failed',
] as const;

export type JobPhase = (typeof jobPhases)[number];

export const jobErrorCodeSchema = z.enum(JOB_ERROR_CODES);

export const jobProgressSchema = z.object({
  kind: z.literal('progress'),
  jobId: z.string().min(1),
  phase: z.enum(jobPhases),
  completed: z.number().int().nonnegative().optional(),
  total: z.number().int().positive().optional(),
  message: z.string().max(300).optional(),
});

export const jobResultSchema = z.object({
  kind: z.literal('result'),
  jobId: z.string().min(1),
  outputToken: z.string().min(1),
  mime: z.string().min(1),
  byteLength: z.number().int().nonnegative(),
  suggestedName: z.string().min(1).max(180),
});

export const jobErrorSchema = z.object({
  kind: z.literal('error'),
  jobId: z.string().min(1),
  code: jobErrorCodeSchema,
  safeMessage: z.string().min(1).max(300),
});

export const jobMessageSchema = z.discriminatedUnion('kind', [
  jobProgressSchema,
  jobResultSchema,
  jobErrorSchema,
]);

export type JobMessage = z.infer<typeof jobMessageSchema>;
export type JobProgress = z.infer<typeof jobProgressSchema>;
export type JobResult = z.infer<typeof jobResultSchema>;
export type JobErrorMessage = z.infer<typeof jobErrorSchema>;

export interface JobRequest<T = unknown> {
  jobId: string;
  toolId: string;
  inputs: Array<{ name: string; size: number; mime: string; token: string }>;
  options: T;
  engineVersion?: string;
}

export interface InspectItem {
  ok: true;
  pageCount: number;
}

export interface InspectFailure {
  ok: false;
  code: JobErrorCode;
  safeMessage: string;
}

export type InspectOutcome = InspectItem | InspectFailure;

export interface WorkerSuccess {
  type: 'result';
  jobId: string;
  buffer: ArrayBuffer;
  pageCount: number;
}

export type SplitOptions =
  { mode: 'ranges'; ranges: string } | { mode: 'pages' } | { mode: 'every'; every: number };

export type RotateOptions = {
  degrees: 90 | 180 | 270;
  pages: 'all' | string;
};

export type PdfSaveKind =
  'extract' | 'delete' | 'reorder' | 'reverse' | 'duplicate' | 'watermark' | 'number' | 'images';

export type ExtractOptions = { pages: string };
export type DeleteOptions = { pages: string };
export type ReorderOptions = { order: number[] };
export type DuplicateOptions = { pages: string; copies: number };
export type ReverseOptions = { pages: 'all' };
export type WatermarkOptions = {
  text: string;
  opacity: number;
  position: 'center' | 'top' | 'bottom';
  angle: 0 | 30 | 45;
  pages: 'all' | string;
};
export type PageNumberOptions = {
  position: 'bottom-center' | 'bottom-right' | 'top-right';
  format: 'n' | 'n-of-total' | 'page-n';
  start: number;
};
export type ImagesPdfOptions = { margin: 0 | 18 | 36 };
export type PdfSaveOptions =
  | ExtractOptions
  | DeleteOptions
  | ReorderOptions
  | DuplicateOptions
  | ReverseOptions
  | WatermarkOptions
  | PageNumberOptions
  | ImagesPdfOptions;

export interface WorkerSplitSuccess {
  type: 'split-result';
  jobId: string;
  buffer: ArrayBuffer;
  pageCount: number;
  outputCount: number;
  mime: 'application/pdf' | 'application/zip';
}

export interface WorkerFailure {
  type: 'error';
  jobId: string;
  code: JobErrorCode;
  safeMessage: string;
}

export interface WorkerProgress {
  type: 'progress';
  jobId: string;
  phase: 'validating' | 'processing' | 'writing';
  completed: number;
  total: number;
}

export interface WorkerInspected {
  type: 'inspected';
  jobId: string;
  items: InspectOutcome[];
}

export type WorkerOutbound =
  WorkerSuccess | WorkerSplitSuccess | WorkerFailure | WorkerProgress | WorkerInspected;

export interface WorkerInbound {
  type: 'inspect' | 'merge' | 'split' | 'rotate' | PdfSaveKind | 'cancel';
  jobId: string;
  files?: ArrayBuffer[];
  options?: SplitOptions | RotateOptions | PdfSaveOptions;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function parseWorkerOutbound(value: unknown): WorkerOutbound | null {
  if (!isRecord(value) || typeof value.jobId !== 'string' || typeof value.type !== 'string') {
    return null;
  }
  if (value.type === 'progress') {
    if (
      (value.phase === 'validating' || value.phase === 'processing' || value.phase === 'writing') &&
      Number.isSafeInteger(value.completed) &&
      Number.isSafeInteger(value.total) &&
      typeof value.completed === 'number' &&
      value.completed >= 0 &&
      typeof value.total === 'number' &&
      value.total > 0 &&
      value.completed <= value.total
    ) {
      return {
        type: 'progress',
        jobId: value.jobId,
        phase: value.phase,
        completed: value.completed,
        total: value.total,
      };
    }
    return null;
  }
  if (
    (value.type === 'result' || value.type === 'split-result') &&
    value.buffer instanceof ArrayBuffer &&
    value.buffer.byteLength > 0 &&
    typeof value.pageCount === 'number' &&
    Number.isSafeInteger(value.pageCount) &&
    value.pageCount > 0
  ) {
    if (value.type === 'split-result') {
      const mime = value.outputCount === 1 ? 'application/pdf' : 'application/zip';
      if (
        typeof value.outputCount !== 'number' ||
        !Number.isSafeInteger(value.outputCount) ||
        value.outputCount < 1 ||
        value.outputCount > 100 ||
        value.pageCount < value.outputCount ||
        value.pageCount > 1000 ||
        value.mime !== mime
      )
        return null;
      return {
        type: 'split-result',
        jobId: value.jobId,
        buffer: value.buffer,
        pageCount: value.pageCount,
        outputCount: value.outputCount,
        mime,
      };
    }
    return {
      type: 'result',
      jobId: value.jobId,
      buffer: value.buffer,
      pageCount: value.pageCount,
    };
  }
  if (
    value.type === 'error' &&
    typeof value.code === 'string' &&
    typeof value.safeMessage === 'string'
  ) {
    const code = jobErrorCodeSchema.safeParse(value.code);
    if (!code.success || value.safeMessage.length === 0 || value.safeMessage.length > 300)
      return null;
    return { type: 'error', jobId: value.jobId, code: code.data, safeMessage: value.safeMessage };
  }
  if (value.type === 'inspected' && Array.isArray(value.items)) {
    const items: InspectOutcome[] = [];
    for (const item of value.items) {
      if (!isRecord(item) || typeof item.ok !== 'boolean') return null;
      if (
        item.ok === true &&
        typeof item.pageCount === 'number' &&
        Number.isSafeInteger(item.pageCount) &&
        item.pageCount > 0
      ) {
        items.push({ ok: true, pageCount: item.pageCount });
        continue;
      }
      if (
        item.ok === false &&
        typeof item.code === 'string' &&
        typeof item.safeMessage === 'string'
      ) {
        const code = jobErrorCodeSchema.safeParse(item.code);
        if (!code.success || item.safeMessage.length < 1 || item.safeMessage.length > 300)
          return null;
        items.push({ ok: false, code: code.data, safeMessage: item.safeMessage });
        continue;
      }
      return null;
    }
    return { type: 'inspected', jobId: value.jobId, items };
  }
  return null;
}
