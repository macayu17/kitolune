import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createTextPdf, pdfFile, STUDIO_REPORT_DIR } from './support';

test.use({ serviceWorkers: 'block' });

test('Studio worker acknowledges a cancelled render before delayed encoding finishes', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const state = window as unknown as {
      studioWorker: Worker;
      renderRequest: { id: string; type: string; data: { name: string; args: unknown[] } };
    };
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        const wrapper = URL.createObjectURL(
          new Blob(
            [
              `import ${JSON.stringify(String(url))};
          const encode = OffscreenCanvas.prototype.convertToBlob;
          OffscreenCanvas.prototype.convertToBlob = function(options) {
            return encode.call(this, options).then(blob => new Promise(resolve => setTimeout(() => resolve(blob), 250)));
          };`,
            ],
            { type: 'text/javascript' },
          ),
        );
        super(wrapper, options);
        state.studioWorker = this;
        const terminate = this.terminate.bind(this);
        this.terminate = () => {
          URL.revokeObjectURL(wrapper);
          terminate();
        };
      }
      override postMessage(
        message: unknown,
        transfer: Transferable[] | StructuredSerializeOptions = [],
      ): void {
        const request = message as typeof state.renderRequest;
        if (request?.type === 'ExecuteRequest' && request.data?.name === 'renderPage') {
          state.renderRequest = request;
        }
        if (Array.isArray(transfer)) super.postMessage(message, transfer);
        else super.postMessage(message, transfer);
      }
    };
  });
  await page.goto('/pdf/studio/');
  if (!(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))) {
    await expect(
      page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
    ).toBeVisible();
    test.skip(true, 'Worker canvas is unavailable in this browser; cancellation cannot be tested.');
  }
  const input = page.locator('label input[type=file]');
  await expect(input).toBeEnabled();
  await input.setInputFiles(pdfFile('synthetic-cancel.pdf', await createTextPdf(['CANCEL CHECK'])));
  await expect(page.getByRole('img', { name: 'Page 1', exact: true })).toBeVisible();
  const outcome = await page.evaluate(async () => {
    const state = window as unknown as {
      studioWorker: Worker;
      renderRequest: { id: string; type: string; data: { name: string; args: unknown[] } };
    };
    return new Promise<{ type: string; errorType?: string; reason?: unknown }>(
      (resolve, reject) => {
        const id = 'synthetic-render-cancellation-proof';
        const timer = setTimeout(() => reject(new Error('Cancellation did not settle.')), 10_000);
        const handle = (event: MessageEvent) => {
          if (event.data?.id !== id || event.data.type !== 'ExecuteResponse') return;
          clearTimeout(timer);
          state.studioWorker.removeEventListener('message', handle);
          resolve({
            type: event.data.data.type,
            errorType: event.data.data.value?.type,
            reason: event.data.data.value?.reason,
          });
        };
        state.studioWorker.addEventListener('message', handle);
        state.studioWorker.postMessage({ ...state.renderRequest, id });
        state.studioWorker.postMessage({ id, type: 'AbortRequest' });
      },
    );
  });
  await page.getByRole('button', { name: 'Close PDF', exact: true }).click();
  await mkdir(STUDIO_REPORT_DIR, { recursive: true });
  await writeFile(
    `${STUDIO_REPORT_DIR}/worker-cancellation-${info.project.name}-${info.repeatEachIndex}.json`,
    JSON.stringify({ browser: info.project.name, ...outcome }, null, 2) + '\n',
  );
  expect(outcome.type).toBe('error');
  expect(outcome.errorType).toBe('abort');
});
