import { mkdir, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { createBenchmarkPdf } from '../packages/testing-fixtures/src';
import { pdfFile, STUDIO_REPORT_DIR, watchNetwork } from './support';

test('Studio keeps a 250-page scroll virtualized and releases the document on close', async ({
  page,
  context,
}, info) => {
  const network = await watchNetwork(context);
  await page.addInitScript(() => {
    const diagnostics = { errors: [] as unknown[], cancelled: 0 };
    (window as unknown as { renderDiagnostics: typeof diagnostics }).renderDiagnostics =
      diagnostics;
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', (event) => {
          if (event.data?.data?.type !== 'error') return;
          if (event.data.data.value?.type === 'abort') diagnostics.cancelled++;
          else diagnostics.errors.push(event.data);
        });
      }
    };
  });
  await page.goto('/pdf/studio/');
  if (!(await page.evaluate(() => typeof OffscreenCanvas !== 'undefined'))) {
    info.annotations.push({
      type: 'unsupported-capability',
      description: 'Worker canvas absent; renderer scroll cannot be measured.',
    });
    await expect(
      page.getByRole('alert').filter({ hasText: 'requires worker canvas support' }),
    ).toBeVisible();
    return;
  }
  const bytes = await createBenchmarkPdf({ id: 'large_250_pages', pages: 250, imageEvery: 3 });
  const input = page.locator('label input[type=file]');
  await expect(input).toBeEnabled({ timeout: 60_000 });
  await input.setInputFiles(pdfFile('synthetic-250.pdf', bytes));
  await expect(page.getByRole('img', { name: 'Page 1', exact: true })).toBeVisible();
  const viewport = page.getByLabel('Page viewport');
  await viewport.evaluate((element) => {
    const state = {
      running: true,
      frames: [] as number[],
      longTasks: [] as number[],
      maxMountedImages: 0,
    };
    (window as unknown as { scrollProof: typeof state }).scrollProof = state;
    let previous: number | null = null;
    const frame = (now: number) => {
      if (previous !== null) state.frames.push(now - previous);
      previous = now;
      state.maxMountedImages = Math.max(
        state.maxMountedImages,
        element.querySelectorAll('img').length,
      );
      if (state.running) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
      const observer = new PerformanceObserver((list) =>
        state.longTasks.push(...list.getEntries().map((entry) => entry.duration)),
      );
      observer.observe({ entryTypes: ['longtask'] });
      (window as unknown as { stopLongTaskObserver: () => void }).stopLongTaskObserver = () =>
        observer.disconnect();
    }
  });
  await viewport.focus();
  for (let count = 0; count < 20; count++) await page.keyboard.press('PageDown');
  for (let count = 0; count < 25; count++)
    await viewport.evaluate(
      (element, index) =>
        new Promise<void>((resolve) => {
          element.scrollTop = element.scrollHeight * (index / 24);
          requestAnimationFrame(() => resolve());
        }),
      count,
    );
  await expect(page.getByTestId('studio-page-status')).toContainText('250 of 250');
  let finalPageRendered = true;
  try {
    const finalImage = page.getByRole('img', { name: 'Page 250', exact: true });
    await expect(finalImage).toBeVisible();
    await expect(finalImage).toHaveJSProperty('complete', true);
    const dimensions = await finalImage.evaluate((element) => {
      const image = element as HTMLImageElement;
      return { width: image.naturalWidth, height: image.naturalHeight };
    });
    expect(dimensions.width).toBeGreaterThan(0);
    expect(dimensions.height).toBeGreaterThan(0);
  } catch {
    finalPageRendered = false;
  }
  const metrics = await page.evaluate(() => {
    const state = (
      window as unknown as {
        scrollProof: {
          running: boolean;
          frames: number[];
          longTasks: number[];
          maxMountedImages: number;
        };
      }
    ).scrollProof;
    state.running = false;
    (window as unknown as { stopLongTaskObserver?: () => void }).stopLongTaskObserver?.();
    const viewport = document.querySelector('[aria-label="Page viewport"]');
    const diagnostics = (
      window as unknown as {
        renderDiagnostics: { errors: unknown[]; cancelled: number };
      }
    ).renderDiagnostics;
    return {
      ...state,
      renderErrors: diagnostics.errors,
      cancelledRenders: diagnostics.cancelled,
      viewport: viewport
        ? {
            top: viewport.scrollTop,
            height: viewport.clientHeight,
            scrollHeight: viewport.scrollHeight,
            pages: [...viewport.querySelectorAll('[data-page-index]')].map((item) =>
              item.getAttribute('data-page-index'),
            ),
            images: [...viewport.querySelectorAll('img')].map((image) => ({
              page: image.getAttribute('aria-label'),
              complete: image.complete,
              width: image.naturalWidth,
              height: image.naturalHeight,
            })),
          }
        : null,
    };
  });
  await mkdir(`${STUDIO_REPORT_DIR}/screenshots`, { recursive: true });
  if (finalPageRendered) {
    await viewport.screenshot({
      path: `${STUDIO_REPORT_DIR}/screenshots/page-250-${info.project.name}-${info.repeatEachIndex}.png`,
      animations: 'disabled',
    });
  }
  await page.getByRole('button', { name: 'Close PDF', exact: true }).click();
  await expect(page.getByLabel('PDF pages')).toHaveCount(0);
  await mkdir(STUDIO_REPORT_DIR, { recursive: true });
  await writeFile(
    `${STUDIO_REPORT_DIR}/scroll-${info.project.name}-${info.repeatEachIndex}.json`,
    JSON.stringify(
      { browser: info.project.name, pages: 250, finalPageRendered, ...metrics },
      null,
      2,
    ) + '\n',
  );
  expect(finalPageRendered, 'Page counter reached 250 but its image did not render.').toBe(true);
  expect(metrics.maxMountedImages).toBeGreaterThan(0);
  expect(metrics.maxMountedImages).toBeLessThanOrEqual(20);
  expect(metrics.renderErrors).toEqual([]);
  expect(network.external).toEqual([]);
});
