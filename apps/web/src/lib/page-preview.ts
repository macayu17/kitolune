import type { WebWorkerEngine } from '@embedpdf/engines/worker';
import {
  PdfActionType,
  PdfErrorCode,
  type PdfBookmarkObject,
  type PdfDocumentObject,
  type PdfPageObject,
} from '@embedpdf/models';
import type { StudioEngine } from './studio-engine';

const TARGET_EDGE = 144;

let opening: Promise<WebWorkerEngine | null> | null = null;
let current: StudioEngine | null = null;
let revokePack: (() => void) | null = null;
let startAbort: AbortController | null = null;
let chain: Promise<unknown> = Promise.resolve();

async function engine(): Promise<WebWorkerEngine | null> {
  if (typeof OffscreenCanvas === 'undefined') return null;
  if (current?.disposed) {
    revokePack?.();
    revokePack = null;
    current = null;
    opening = null;
  }
  if (current) return current.engine;
  if (!opening) {
    const controller = new AbortController();
    startAbort = controller;
    const signal = controller.signal;
    opening = (async () => {
      const { loadStudioWasm } = await import('./studio-pack');
      const { createStudioEngine } = await import('./studio-engine');
      const pack = await loadStudioWasm(signal);
      try {
        const started = await createStudioEngine(pack, signal);
        if (signal.aborted || startAbort !== controller) {
          started.dispose();
          pack.revoke();
          return null;
        }
        revokePack = pack.revoke;
        current = started;
        return started.engine;
      } catch (error) {
        pack.revoke();
        throw error;
      }
    })().catch(() => {
      if (startAbort === controller) {
        opening = null;
        current = null;
      }
      return null;
    });
  }
  return opening;
}

export function releasePagePreviews(): void {
  startAbort?.abort();
  startAbort = null;
  current?.dispose();
  current = null;
  revokePack?.();
  revokePack = null;
  opening = null;
  chain = Promise.resolve();
}

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = chain.then(job, job);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function paintPage(
  pdf: WebWorkerEngine,
  doc: PdfDocumentObject,
  page: PdfPageObject | undefined,
  edge: number,
  signal: AbortSignal,
): Promise<string | null> {
  if (
    !page ||
    signal.aborted ||
    current?.engine !== pdf ||
    current.disposed ||
    page.size.width < 1 ||
    page.size.height < 1
  )
    return null;
  const turned = page.rotation === 1 || page.rotation === 3;
  const width = turned ? page.size.height : page.size.width;
  const height = turned ? page.size.width : page.size.height;
  const task = pdf.renderPage(doc, page, {
    scaleFactor: edge / Math.max(width, height),
    dpr: 1,
    imageType: 'image/png',
    withAnnotations: true,
    withForms: true,
  });
  const cancel = () => task.abort({ code: PdfErrorCode.Cancelled, message: 'Preview cancelled.' });
  signal.addEventListener('abort', cancel, { once: true });
  if (signal.aborted) cancel();
  try {
    const blob = await task.toPromise();
    return signal.aborted || current?.engine !== pdf || current.disposed
      ? null
      : URL.createObjectURL(blob);
  } finally {
    signal.removeEventListener('abort', cancel);
  }
}

async function renderOne(file: File, signal: AbortSignal): Promise<string | null> {
  if (signal.aborted) return null;
  const pdf = await engine();
  if (!pdf || signal.aborted) return null;
  const content = await file.arrayBuffer();
  if (signal.aborted || current?.engine !== pdf || current.disposed) return null;
  const doc = await pdf
    .openDocumentBuffer({ id: crypto.randomUUID(), content })
    .toPromise()
    .catch(() => null);
  if (!doc) return null;
  try {
    if (signal.aborted) return null;
    return await paintPage(pdf, doc, doc.pages[0], TARGET_EDGE, signal);
  } catch {
    return null;
  } finally {
    if (current?.engine === pdf && !current.disposed)
      await pdf
        .closeDocument(doc)
        .toPromise()
        .catch(() => undefined);
  }
}

export function renderDocumentPages(
  file: File,
  options: { edge: number; maxPages: number; signal: AbortSignal },
): Promise<string[] | null> {
  return enqueue(() => renderPages(file, options)).catch(() => null);
}

async function renderPages(
  file: File,
  options: { edge: number; maxPages: number; signal: AbortSignal },
): Promise<string[] | null> {
  const { edge, maxPages, signal } = options;
  if (signal.aborted) return null;
  const pdf = await engine();
  if (!pdf || signal.aborted) return null;
  const content = await file.arrayBuffer();
  if (signal.aborted || current?.engine !== pdf || current.disposed) return null;
  const doc = await pdf
    .openDocumentBuffer({ id: crypto.randomUUID(), content })
    .toPromise()
    .catch(() => null);
  if (!doc) return null;
  const urls: string[] = [];
  try {
    const limit = Math.min(doc.pages.length, maxPages);
    for (let index = 0; index < limit; index += 1) {
      if (signal.aborted) {
        for (const url of urls) URL.revokeObjectURL(url);
        return null;
      }
      const page = doc.pages[index];
      if (!page) continue;
      const url = await paintPage(pdf, doc, page, edge, signal);
      if (url) urls.push(url);
    }
    if (signal.aborted) {
      for (const url of urls) URL.revokeObjectURL(url);
      return null;
    }
    return urls;
  } catch {
    for (const url of urls) URL.revokeObjectURL(url);
    return null;
  } finally {
    if (current?.engine === pdf && !current.disposed)
      await pdf
        .closeDocument(doc)
        .toPromise()
        .catch(() => undefined);
  }
}

export function renderFirstPage(file: File, signal: AbortSignal): Promise<string | null> {
  return enqueue(() => renderOne(file, signal)).catch(() => null);
}

export type PageFrame = { url: string; width: number; height: number };

export function renderPageFrame(
  file: File,
  pageIndex: number,
  signal: AbortSignal,
  edge = 720,
): Promise<PageFrame | null> {
  return enqueue(() => renderFrame(file, pageIndex, signal, edge)).catch(() => null);
}

async function renderFrame(
  file: File,
  pageIndex: number,
  signal: AbortSignal,
  edge: number,
): Promise<PageFrame | null> {
  if (!Number.isInteger(edge) || edge < 144 || edge > 1440) return null;
  if (signal.aborted) return null;
  const pdf = await engine();
  if (!pdf || signal.aborted) return null;
  const content = await file.arrayBuffer();
  if (signal.aborted || current?.engine !== pdf || current.disposed) return null;
  const doc = await pdf
    .openDocumentBuffer({ id: crypto.randomUUID(), content })
    .toPromise()
    .catch(() => null);
  if (!doc) return null;
  try {
    const page = doc.pages[pageIndex];
    if (!page) return null;
    const turned = page.rotation === 1 || page.rotation === 3;
    const width = turned ? page.size.height : page.size.width;
    const height = turned ? page.size.width : page.size.height;
    const url = await paintPage(pdf, doc, page, edge, signal);
    if (!url) return null;
    return { url, width, height };
  } catch {
    return null;
  } finally {
    if (current?.engine === pdf && !current.disposed)
      await pdf
        .closeDocument(doc)
        .toPromise()
        .catch(() => undefined);
  }
}

export function renderChosenPages(
  file: File,
  options: { edge: number; pages: number[]; signal: AbortSignal },
): Promise<(string | null)[] | null> {
  return enqueue(() => renderSelection(file, options)).catch(() => null);
}

async function renderSelection(
  file: File,
  options: { edge: number; pages: number[]; signal: AbortSignal },
): Promise<(string | null)[] | null> {
  const { edge, pages, signal } = options;
  if (signal.aborted) return null;
  const pdf = await engine();
  if (!pdf || signal.aborted) return null;
  const content = await file.arrayBuffer();
  if (signal.aborted || current?.engine !== pdf || current.disposed) return null;
  const doc = await pdf
    .openDocumentBuffer({ id: crypto.randomUUID(), content })
    .toPromise()
    .catch(() => null);
  if (!doc) return null;
  const urls: (string | null)[] = [];
  try {
    for (const index of pages) {
      if (signal.aborted) {
        for (const url of urls) if (url) URL.revokeObjectURL(url);
        return null;
      }
      const url = await paintPage(pdf, doc, doc.pages[index], edge, signal);
      urls.push(url);
    }
    if (signal.aborted) {
      for (const url of urls) if (url) URL.revokeObjectURL(url);
      return null;
    }
    return urls;
  } catch {
    for (const url of urls) if (url) URL.revokeObjectURL(url);
    return null;
  } finally {
    if (current?.engine === pdf && !current.disposed)
      await pdf
        .closeDocument(doc)
        .toPromise()
        .catch(() => undefined);
  }
}

export class PreviewLimitError extends Error {}

export type RasterImage = { page: number; blob: Blob; width: number; height: number };
export type PdfRasterFormat = 'image/png' | 'image/jpeg' | 'image/webp';

const MAX_EDGE = 4096;
const MAX_PIXELS = 12_000_000;

async function withDocument<T>(
  file: File,
  signal: AbortSignal,
  work: (pdf: WebWorkerEngine, doc: PdfDocumentObject) => Promise<T>,
): Promise<T | null> {
  if (signal.aborted) return null;
  const pdf = await engine();
  if (!pdf || signal.aborted) return null;
  const content = await file.arrayBuffer();
  if (signal.aborted || current?.engine !== pdf || current.disposed) return null;
  const doc = await pdf
    .openDocumentBuffer({ id: crypto.randomUUID(), content })
    .toPromise()
    .catch(() => null);
  if (!doc) return null;
  try {
    if (signal.aborted) return null;
    return await work(pdf, doc);
  } finally {
    if (current?.engine === pdf && !current.disposed)
      await pdf
        .closeDocument(doc)
        .toPromise()
        .catch(() => undefined);
  }
}

export function renderPageImages(
  file: File,
  options: {
    pages: number[];
    dpi: 72 | 150 | 300;
    format: PdfRasterFormat;
    transparent: boolean;
    signal: AbortSignal;
  },
): Promise<RasterImage[] | null> {
  return enqueue(() => renderImages(file, options));
}

async function renderImages(
  file: File,
  options: {
    pages: number[];
    dpi: 72 | 150 | 300;
    format: PdfRasterFormat;
    transparent: boolean;
    signal: AbortSignal;
  },
): Promise<RasterImage[] | null> {
  return withDocument(file, options.signal, async (pdf, doc) => {
    const images: RasterImage[] = [];
    let used = 0;
    const scale = options.dpi / 72;
    for (const index of options.pages) {
      if (options.signal.aborted) return images;
      const page = doc.pages[index];
      if (!page || page.size.width < 1 || page.size.height < 1)
        throw new PreviewLimitError(`Page ${index + 1} has no usable size.`);
      const turned = page.rotation === 1 || page.rotation === 3;
      const width = turned ? page.size.height : page.size.width;
      const height = turned ? page.size.width : page.size.height;
      const pxW = Math.max(1, Math.round(width * scale));
      const pxH = Math.max(1, Math.round(height * scale));
      if (Math.max(pxW, pxH) > MAX_EDGE)
        throw new PreviewLimitError(
          `Page ${index + 1} would be ${pxW} by ${pxH} pixels. Choose a lower DPI.`,
        );
      used += pxW * pxH;
      if (used > MAX_PIXELS)
        throw new PreviewLimitError(
          'That many pages at this DPI is too large for this browser. Choose fewer pages or a lower DPI.',
        );
      const task = pdf.renderPage(doc, page, {
        scaleFactor: scale,
        dpr: 1,
        imageType: options.format,
        imageQuality: options.format === 'image/png' ? undefined : 0.92,
        withAnnotations: true,
        withForms: true,
        transparentBackground: options.format === 'image/png' && options.transparent,
      });
      const cancel = () =>
        task.abort({ code: PdfErrorCode.Cancelled, message: 'Export cancelled.' });
      options.signal.addEventListener('abort', cancel, { once: true });
      if (options.signal.aborted) cancel();
      try {
        const blob = await task.toPromise();
        if (options.signal.aborted || current?.engine !== pdf || current.disposed) return images;
        if (options.format === 'image/webp' && blob.type !== 'image/webp')
          throw new PreviewLimitError('This browser cannot encode WebP. Choose PNG or JPEG.');
        images.push({ page: index + 1, blob, width: pxW, height: pxH });
      } finally {
        options.signal.removeEventListener('abort', cancel);
      }
    }
    return images;
  });
}

export function bookmarkPages(file: File, includeNested: boolean, signal: AbortSignal) {
  return enqueue(() =>
    withDocument(file, signal, async (pdf, doc) => {
      const task = pdf.getBookmarks(doc);
      const cancel = () =>
        task.abort({ code: PdfErrorCode.Cancelled, message: 'Bookmark reading cancelled.' });
      signal.addEventListener('abort', cancel, { once: true });
      if (signal.aborted) cancel();
      try {
        const { bookmarks } = await task.toPromise();
        const pages: number[] = [];
        const lists: PdfBookmarkObject[][] = [bookmarks];
        while (lists.length) {
          for (const { target, children } of lists.pop()!) {
            if (includeNested && children?.length) lists.push(children);
            if (target?.type === 'destination') pages.push(target.destination.pageIndex + 1);
            if (target?.type === 'action' && target.action.type === PdfActionType.Goto)
              pages.push(target.action.destination.pageIndex + 1);
          }
        }
        return pages;
      } finally {
        signal.removeEventListener('abort', cancel);
      }
    }),
  );
}

export function extractPageText(
  file: File,
  pages: number[],
  signal: AbortSignal,
): Promise<string[] | null> {
  return enqueue(() =>
    withDocument(file, signal, async (pdf, doc) => {
      const lines: string[] = [];
      for (const index of pages) {
        if (signal.aborted) return lines;
        if (!doc.pages[index]) throw new PreviewLimitError(`Page ${index + 1} is not in this PDF.`);
        const task = pdf.extractText(doc, [index]);
        const cancel = () =>
          task.abort({ code: PdfErrorCode.Cancelled, message: 'Extract cancelled.' });
        signal.addEventListener('abort', cancel, { once: true });
        if (signal.aborted) cancel();
        try {
          lines.push(await task.toPromise());
        } finally {
          signal.removeEventListener('abort', cancel);
        }
      }
      return lines;
    }),
  );
}

export function extractPdfTableRuns(file: File, indexes: number[], signal: AbortSignal) {
  return enqueue(() =>
    withDocument(file, signal, async (pdf, doc) => {
      const pages: { width: number; runs: { x: number; y: number; text: string }[] }[] = [];
      for (const index of indexes) {
        signal.throwIfAborted();
        const page = doc.pages[index];
        if (!page || page.size.width <= 0)
          throw new PreviewLimitError(`Page ${index + 1} has no usable size.`);
        if (page.rotation)
          throw new PreviewLimitError(`Page ${index + 1} is rotated. Select upright pages.`);
        const task = pdf.getPageTextRuns(doc, page);
        const cancel = () =>
          task.abort({ code: PdfErrorCode.Cancelled, message: 'Reading cancelled.' });
        signal.addEventListener('abort', cancel, { once: true });
        if (signal.aborted) cancel();
        try {
          const { runs } = await task.toPromise();
          if (runs.length > 15_000)
            throw new PreviewLimitError(`Page ${index + 1} has too many text runs.`);
          pages.push({
            width: page.size.width,
            runs: runs.map(({ text, rect }) => ({
              x: rect.origin.x,
              y: rect.origin.y + rect.size.height,
              text,
            })),
          });
        } finally {
          signal.removeEventListener('abort', cancel);
        }
      }
      return pages;
    }),
  );
}
