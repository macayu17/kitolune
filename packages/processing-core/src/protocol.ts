import { z } from 'zod';
import type { BusinessDocument } from './business-documents';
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
  | 'extract'
  | 'delete'
  | 'reorder'
  | 'organize'
  | 'reverse'
  | 'duplicate'
  | 'watermark'
  | 'number'
  | 'images'
  | 'crop'
  | 'resize'
  | 'flip'
  | 'half'
  | 'nup'
  | 'header'
  | 'bates'
  | 'text'
  | 'margin'
  | 'booklet'
  | 'mix'
  | 'sign'
  | 'flatten'
  | 'insert'
  | 'repack'
  | 'repair'
  | 'props'
  | 'invoice'
  | 'ocr-layer'
  | 'attachments'
  | 'embedded-images';

export type ReportKind =
  'meta' | 'sizes' | 'fonts' | 'outline' | 'storage' | 'structure' | 'info-fields';

export type ExtractOptions = { pages: string };
export type DeleteOptions = { pages: string };
export type ReorderOptions = { order: number[] };
export type OrganizeOptions = { pages: { page: number; turns: number }[] };
export type DuplicateOptions = { pages: string; copies: number };
export type ReverseOptions = { pages: 'all' };
export type WatermarkFont =
  'helvetica' | 'helvetica-bold' | 'times' | 'times-bold' | 'courier' | 'courier-bold';
export type WatermarkOptions = {
  text: string;
  opacity: number;
  position: 'center' | 'top' | 'bottom';
  angle: 0 | 30 | 45;
  pages: 'all' | string;
  font?: WatermarkFont;
  size?: number;
  color?: 'ink' | 'gray' | 'red';
};
export type PageNumberFormat =
  'n' | 'n-of-total' | 'page-n' | 'roman' | 'roman-upper' | 'letter' | 'letter-upper';
export type PageNumberPosition =
  'bottom-left' | 'bottom-center' | 'bottom-right' | 'top-left' | 'top-center' | 'top-right';
export type PageNumberOptions = {
  position: PageNumberPosition;
  format: PageNumberFormat;
  start: number;
  pages?: 'all' | string;
};
export type ImagesPdfOptions = {
  margin: 0 | 18 | 36;
  pageSize?: 'fit' | 'a4' | 'letter';
  fit?: 'contain' | 'original';
  orientation?: 'auto' | 'portrait' | 'landscape';
};
export type CropOptions = { margin: 18 | 36 | 72; pages: 'all' | string };
export type ResizeMode = 'a4' | 'letter' | '50' | '75' | '125' | '150';
export type ResizeOptions = { mode: ResizeMode; pages: 'all' | string };
export type FlipOptions = { direction: 'horizontal' | 'vertical'; pages: 'all' | string };
export type HalfOptions = { cut: 'vertical' | 'horizontal'; pages: 'all' | string };
export type NUpOptions = { slots: 2 | 4; pages: 'all' | string };
export type HeaderOptions = {
  text: string;
  place: 'header' | 'footer' | 'both';
  pages: 'all' | string;
};
export type BatesOptions = { prefix: string; start: number; pages: 'all' | string };
export type TextPdfOptions = { text: string; mono?: boolean };
export type MarginOptions = { margin: 18 | 36 | 72 };
export type BookletOptions = { pages: 'all' };
export type MixOptions = { order: 'alternate' };
export type SignOptions = {
  text: string;
  where?: 'last' | 'all';
  align?: 'left' | 'center' | 'right';
  size?: 14 | 18 | 24;
  style?: 'script' | 'plain';
};
export type FlattenOptions = { pages: 'all' };
export type InsertOptions = { where: 'start' | 'end'; count: 1 | 2 | 3 };
export type RepackOptions = { pages: 'all' };
export type InfoOptions = Partial<{
  title: string;
  author: string;
  subject: string;
  keywords: string;
}>;
export type InvoiceOptions = { title: string; body: string } | { document: BusinessDocument };
export type SizeSplitOptions = { maxKiB: number };
/** Recognized words per page, in pixels of the rendered page image (origin top-left). */
export type OcrLayerOptions = {
  pages: {
    width: number;
    height: number;
    words: { text: string; x0: number; y0: number; x1: number; y1: number }[];
  }[];
};
export type PdfSaveOptions =
  | ExtractOptions
  | DeleteOptions
  | ReorderOptions
  | OrganizeOptions
  | DuplicateOptions
  | ReverseOptions
  | WatermarkOptions
  | PageNumberOptions
  | ImagesPdfOptions
  | CropOptions
  | ResizeOptions
  | FlipOptions
  | HalfOptions
  | NUpOptions
  | HeaderOptions
  | BatesOptions
  | TextPdfOptions
  | MarginOptions
  | BookletOptions
  | MixOptions
  | SignOptions
  | FlattenOptions
  | InsertOptions
  | RepackOptions
  | InfoOptions
  | InvoiceOptions
  | OcrLayerOptions;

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

export interface WorkerReport {
  type: 'report';
  jobId: string;
  text: string;
}

export type WorkerOutbound =
  | WorkerSuccess
  | WorkerSplitSuccess
  | WorkerFailure
  | WorkerProgress
  | WorkerInspected
  | WorkerReport;

export interface WorkerInbound {
  type: 'inspect' | 'merge' | 'split' | 'rotate' | 'sized' | ReportKind | PdfSaveKind | 'cancel';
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
  if (value.type === 'report' && typeof value.text === 'string' && value.text.length > 0) {
    return { type: 'report', jobId: value.jobId, text: value.text };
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
