import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer, request } from 'node:http';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import {
  addFilesToMerge,
  createTextPdf,
  expectPageCounts,
  ORIGIN,
  pdfFile,
  readPdfText,
  waitForOfflineCore,
} from './support';

async function updateServer() {
  const source = await readFile('apps/web/out/sw.js', 'utf8');
  const match = /^const MANIFEST = (.+);\n/.exec(source)!;
  const manifest = JSON.parse(match[1]!);
  const nextVersion = manifest.coreVersion === 'b'.repeat(16) ? 'c'.repeat(16) : 'b'.repeat(16);
  let update: 'none' | 'ready' | 'broken' = 'none';
  const server = createServer((incoming, outgoing) => {
    if (incoming.url === '/release-overlap/') {
      outgoing.setHeader('content-type', 'text/html');
      outgoing.end(
        '<!doctype html><title>Previous release</title><p id="previous">Previous release</p>',
      );
      return;
    }
    if (incoming.url === '/_next/static/chunks/previous-release.css') {
      outgoing.setHeader('content-type', 'text/css');
      outgoing.end('#previous { color: rgb(1, 2, 3); }');
      return;
    }
    if (incoming.url === '/sw.js') {
      const next = { ...manifest, coreVersion: nextVersion };
      if (update === 'broken')
        next.coreAssets = [
          ...next.coreAssets,
          { ...next.coreAssets[0], url: '/missing-update.js' },
        ];
      outgoing.setHeader('content-type', 'text/javascript');
      outgoing.setHeader('cache-control', 'no-store');
      outgoing.end(
        update === 'none'
          ? source
          : source.replace(match[0], `const MANIFEST = ${JSON.stringify(next)};\n`),
      );
      return;
    }
    const upstream = request(`${ORIGIN}${incoming.url}`, (response) => {
      outgoing.writeHead(response.statusCode!, response.headers);
      response.pipe(outgoing);
    });
    upstream.on('error', () => {
      outgoing.writeHead(502);
      outgoing.end();
    });
    upstream.end();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Update test server did not bind.');
  return {
    origin: `http://127.0.0.1:${address.port}`,
    oldVersion: manifest.coreVersion,
    nextVersion,
    publish: (mode: 'ready' | 'broken') => {
      update = mode;
    },
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
}

test('waiting update preserves open documents, announces readiness and applies after all tabs close', async ({
  page,
  context,
  browserName,
}, testInfo) => {
  test.setTimeout(300_000);
  test.skip(
    browserName === 'webkit',
    'Windows WebKit does not run service workers; no update lifecycle claim.',
  );
  const server = await updateServer();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    // The outgoing page can still be open when the new offline app finishes installing.
    await page.goto(`${server.origin}/release-overlap/`);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = '/_next/static/chunks/previous-release.css';
      document.head.append(css);
    });
    expect(await page.evaluate(() => navigator.serviceWorker.controller === null)).toBe(true);
    await expect(page.locator('#previous')).toHaveCSS('color', 'rgb(1, 2, 3)');
    await page.goto(`${server.origin}/pdf/merge/`);
    await waitForOfflineCore(page);
    await addFilesToMerge(page, [
      pdfFile('one.pdf', await createTextPdf(['UPDATE-ONE'])),
      pdfFile('two.pdf', await createTextPdf(['UPDATE-TWO'])),
    ]);
    await expectPageCounts(page, 2);
    const second = await context.newPage();
    await second.goto(`${server.origin}/pdf/merge/`);
    await waitForOfflineCore(second);
    server.publish('ready');
    const started = context.waitForEvent('serviceworker');
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.update());
    const waiting = await started;
    // The installer verifies the expanded shell before the update can be offered.
    await expect
      .poll(
        () =>
          page.evaluate(
            async () => (await navigator.serviceWorker.getRegistration())?.waiting?.state,
          ),
        { timeout: 120_000 },
      )
      .toBe('installed');
    const notice = page.getByRole('status', { name: 'Application update' });
    await expect(notice).toContainText('Update downloaded.');
    await expect(second.getByRole('status', { name: 'Application update' })).toBeVisible();
    expect(
      (await new AxeBuilder({ page }).include('.app-update-notice').analyze()).violations,
    ).toEqual([]);
    await mkdir('.bench/screenshots', { recursive: true });
    const desktop = page.viewportSize()!;
    const screenshots = [];
    for (const viewport of [desktop, { width: 375, height: 812 }]) {
      await page.setViewportSize(viewport);
      const box = await notice.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
      const file = `.bench/screenshots/update-notice-${testInfo.project.name}-${viewport.width}.png`;
      await page.screenshot({ path: file, fullPage: true });
      screenshots.push({ url: page.url(), viewport, file });
    }
    await writeFile(
      `.bench/screenshots/update-notice-${testInfo.project.name}.json`,
      JSON.stringify(screenshots, null, 2) + '\n',
    );
    await page.setViewportSize(desktop);
    expect(
      await page.evaluate(
        async () => (await (await fetch('/offline-manifest.json')).json()).coreVersion,
      ),
    ).toBe(server.oldVersion);
    await expectPageCounts(page, 2);
    await notice.getByRole('button', { name: 'Later', exact: true }).focus();
    await notice.getByRole('button', { name: 'Later', exact: true }).press('Enter');
    await expect(notice).toHaveCount(0);
    await page.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download merged PDF' }).click(),
    ]);
    expect(await readPdfText((await download.path())!)).toEqual(['UPDATE-ONE', 'UPDATE-TWO']);
    await page.reload();
    await expect(notice).toBeVisible();
    const activated = waiting.evaluate(
      () =>
        new Promise<boolean>((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error('Update did not activate after tabs closed.')),
            30_000,
          );
          self.addEventListener(
            'activate',
            () => {
              clearTimeout(timeout);
              resolve(true);
            },
            { once: true },
          );
        }),
    );
    await page.close();
    expect(
      await second.evaluate(
        async () => !!(await navigator.serviceWorker.getRegistration())!.waiting,
      ),
    ).toBe(true);
    await second.close();
    await activated;
    await context.setOffline(true);
    const reopened = await context.newPage();
    await reopened.goto(`${server.origin}/pdf/merge/`);
    expect(await waitForOfflineCore(reopened)).toBe(server.nextVersion);
    await expect(reopened.getByRole('status', { name: 'Application update' })).toHaveCount(0);
    await addFilesToMerge(reopened, [
      pdfFile('new-one.pdf', await createTextPdf(['NEW-ONE'])),
      pdfFile('new-two.pdf', await createTextPdf(['NEW-TWO'])),
    ]);
    await expectPageCounts(reopened, 2);
    await reopened.getByRole('button', { name: 'Merge PDFs', exact: true }).click();
    const [offlineDownload] = await Promise.all([
      reopened.waitForEvent('download'),
      reopened.getByRole('link', { name: 'Download merged PDF' }).click(),
    ]);
    expect(await readPdfText((await offlineDownload.path())!)).toEqual(['NEW-ONE', 'NEW-TWO']);
    expect(errors).toEqual([]);
  } finally {
    await context.setOffline(false);
    await server.close();
  }
});

test('failed update never announces readiness and keeps the installed app usable offline', async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(300_000);
  test.skip(
    browserName === 'webkit',
    'Windows WebKit does not run service workers; no update lifecycle claim.',
  );
  const server = await updateServer();
  try {
    await page.goto(`${server.origin}/pdf/merge/`);
    await waitForOfflineCore(page);
    server.publish('broken');
    await page.evaluate(async () => {
      const registration = (await navigator.serviceWorker.getRegistration())!;
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Broken update did not fail.')), 120_000);
        registration.addEventListener(
          'updatefound',
          () => {
            const worker = registration.installing!;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'redundant') {
                clearTimeout(timeout);
                resolve();
              }
            });
          },
          { once: true },
        );
        void registration.update().catch(reject);
      });
    });
    await expect(page.getByRole('status', { name: 'Application update' })).toHaveCount(0);
    await context.setOffline(true);
    await page.reload();
    expect(await waitForOfflineCore(page)).toBe(server.oldVersion);
  } finally {
    await context.setOffline(false);
    await server.close();
  }
});
