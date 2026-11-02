import type { WebWorkerEngine } from '@embedpdf/engines/worker';
import { PdfErrorCode, type PdfDocumentObject, type PdfPageObject } from '@embedpdf/models';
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
