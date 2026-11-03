import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { expect, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export {
  corruptPdf,
  createEncryptedMarkerPdf,
  createTextPdf,
} from '../packages/testing-fixtures/src/index';

const require = createRequire(import.meta.url);
const standardFontDataUrl = `${path
  .join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts')
  .split(path.sep)
  .join('/')}/`;

export const ORIGIN = 'http://127.0.0.1:4183';

export async function trackToolOutputUrls(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const active = new Set<string>();
    Object.defineProperty(window, 'activeToolUrls', { value: active });
    const create = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = (value) => {
      const url = create(value);
      active.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      active.delete(url);
      revoke(url);
    };
  });
}
export const STUDIO_REPORT_DIR =
  process.env.KITOLUNE_STUDIO_REPORT_DIR ??
  path.join('benchmarks/results', new Date().toISOString().replace(/[:.]/g, '-'), 'studio');

export function pdfFile(name: string, bytes: Uint8Array) {
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(bytes) };
}

/** Count visible ink in a PDF-coordinate box on a synthetic Letter-sized page. */
export async function countLetterPageInk(image: Locator, box: [number, number, number, number]) {
  return image.evaluate(async (element, [x, y, width, height]) => {
    const image = element as HTMLImageElement;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0);
    const scaleX = canvas.width / 612;
    const scaleY = canvas.height / 792;
    const pixels = ctx.getImageData(
      Math.round(x * scaleX),
      Math.round((792 - y - height) * scaleY),
      Math.round(width * scaleX),
      Math.round(height * scaleY),
    ).data;
    let dark = 0;
    for (let index = 0; index < pixels.length; index += 4)
      if (pixels[index]! < 180 && pixels[index + 1]! < 180 && pixels[index + 2]! < 180) dark++;
    return dark;
  }, box);
}

/** Independent check of an output PDF with pdf.js (test-only; never shipped). */
export async function readPdfText(filePath: string): Promise<string[]> {
  const task = getDocument({ data: new Uint8Array(await readFile(filePath)), standardFontDataUrl });
  const document = await task.promise;
  const pages: string[] = [];
  for (let number = 1; number <= document.numPages; number += 1) {
    const content = await (await document.getPage(number)).getTextContent();
    pages.push(
      content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .trim(),
    );
  }
  await task.destroy();
  return pages;
}

export interface NetworkLog {
  external: string[];
  requests: Array<{
    url: string;
    method: string;
    body: string | null;
    headers: Record<string, string>;
  }>;
}

/** Records every request the context sees and aborts anything that is not this origin. */
export async function watchNetwork(context: BrowserContext): Promise<NetworkLog> {
  const log: NetworkLog = { external: [], requests: [] };
  context.on('request', (request) => {
    log.requests.push({
      url: request.url(),
      method: request.method(),
      body: request.postData(),
      headers: request.headers(),
    });
  });
  await context.route('**/*', async (route) => {
    const url = route.request().url();
    if (new URL(url).origin === ORIGIN || url.startsWith('blob:') || url.startsWith('data:')) {
      await route.continue();
      return;
    }
    log.external.push(url);
    await route.abort('blockedbyclient');
  });
  return log;
}

/**
 * Wraps page-level egress APIs before any app script runs and counts their use.
 * Read the result with readTrap(page).
 */
export async function installEgressTrap(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const record = (kind: string, detail: string) => {
      const store = ((
        window as unknown as { __egress?: Array<{ kind: string; detail: string }> }
      ).__egress ??= []);
      store.push({ kind, detail: detail.slice(0, 500) });
    };
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
      record(
        'fetch',
        `${method} ${url} ${typeof init?.body === 'string' ? init.body : init?.body ? '[body]' : ''}`,
      );
      return originalFetch(input, init);
    };
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      ...rest: unknown[]
    ) {
      record('xhr', `${method} ${String(url)}`);
      return (open as (...args: unknown[]) => void).call(this, method, url, ...rest);
    } as typeof XMLHttpRequest.prototype.open;
    const send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function (
      this: XMLHttpRequest,
      body?: Document | XMLHttpRequestBodyInit | null,
    ) {
      if (body) record('xhr-body', typeof body === 'string' ? body : '[body]');
      return send.call(this, body);
    };
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
      record('beacon', `${String(url)} ${typeof data === 'string' ? data : ''}`);
      return false;
    };
    const NativeWebSocket = window.WebSocket;
    window.WebSocket = class extends NativeWebSocket {
      constructor(url: string | URL, protocols?: string | string[]) {
        record('websocket', String(url));
        super(url, protocols);
      }
    } as typeof WebSocket;
    const NativeEventSource = window.EventSource;
    window.EventSource = class extends NativeEventSource {
      constructor(url: string | URL, init?: EventSourceInit) {
        record('eventsource', String(url));
        super(url, init);
      }
    } as typeof EventSource;
    const submit = HTMLFormElement.prototype.submit;
    HTMLFormElement.prototype.submit = function (this: HTMLFormElement) {
      record('form', this.action);
      return submit.call(this);
    };
    document.addEventListener(
      'submit',
      (event) => {
        const form = event.target as HTMLFormElement;
        if (form.getAttribute('action')) record('form', form.action);
      },
      true,
    );
  });
}

export async function readTrap(page: Page): Promise<Array<{ kind: string; detail: string }>> {
  return page.evaluate(
    () =>
      (window as unknown as { __egress?: Array<{ kind: string; detail: string }> }).__egress ?? [],
  );
}

export async function waitForOfflineCore(page: Page): Promise<string> {
  let version = '';
  await expect
    .poll(
      async () =>
        page
          .evaluate(async () => {
            const registration = await navigator.serviceWorker.getRegistration();
            if (
              navigator.serviceWorker.controller?.state !== 'activated' ||
              registration?.active?.state !== 'activated'
            )
              return '';
            const manifest = await (await fetch('/offline-manifest.json')).json();
            const stored = (
              await (await caches.open(`kitolune-core-${manifest.coreVersion}`)).keys()
            ).length;
            return stored === manifest.coreAssets.length ? (manifest.coreVersion as string) : '';
          })
          .then((value) => (version = value)),
      { timeout: 60_000 },
    )
    .not.toBe('');
  const controlled = await page.reload();
  expect(controlled?.fromServiceWorker()).toBe(true);
  return version;
}

export async function addFilesToMerge(
  page: Page,
  files: Array<ReturnType<typeof pdfFile>>,
): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles(files);
}

export async function expectPageCounts(page: Page, count: number): Promise<void> {
  await expect(page.getByText(/· \d+ pages?$/)).toHaveCount(count);
}
