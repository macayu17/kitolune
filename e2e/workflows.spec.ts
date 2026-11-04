import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from 'pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { exportWorkflowRecipe, type WorkflowStep } from '../packages/processing-core/src/workflow';
import {
  createEncryptedMarkerPdf,
  createTextPdf,
  installEgressTrap,
  pdfFile,
  readPdfText,
  readTrap,
  trackToolOutputUrls,
  waitForOfflineCore,
  watchNetwork,
} from './support';

async function openWorkflow(page: Page) {
  await page.goto('/workflows/');
  await expect(page.getByRole('heading', { name: 'Workflow builder', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Steps view', exact: true }).click();
  await page.getByRole('button', { name: 'Prepare local tools', exact: true }).click();
  await expect(page.getByText('Tools ready on this device', { exact: true })).toBeVisible();
}

async function importSteps(page: Page, steps: WorkflowStep[], name = 'Imported workflow') {
  const text = await exportWorkflowRecipe({
    schemaVersion: 1,
    id: 'browser-workflow',
    name,
    steps,
  });
  await page.getByLabel('Import recipe', { exact: true }).setInputFiles({
    name: 'workflow.json',
    mimeType: 'application/json',
    buffer: Buffer.from(text),
  });
  await expect(page.getByRole('textbox', { name: 'Recipe name', exact: true })).toHaveValue(name);
}

test.describe('local workflow builder', () => {
  test.use({ serviceWorkers: 'block' });

  test('universal drop transfers selected PDFs into the workflow without another picker', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('input[type=file]')).toBeEnabled();
    await page
      .locator('input[type=file]')
      .setInputFiles([
        pdfFile('PRIVATE_FLOW_DROP_A.pdf', await createTextPdf(['PRIVATE_FLOW_DROP_ONE'])),
        pdfFile('PRIVATE_FLOW_DROP_B.pdf', await createTextPdf(['PRIVATE_FLOW_DROP_TWO'])),
      ]);
    await page.getByRole('button', { name: 'Workflow builder', exact: true }).click();
    await expect(page).toHaveURL(/\/workflows\/$/);
    await expect(page.locator('.workflow-files li')).toHaveCount(2);
    await expect(page.locator('.workflow-files')).toContainText('PRIVATE_FLOW_DROP_A.pdf');
    await expect(page.locator('.workflow-files')).toContainText('PRIVATE_FLOW_DROP_B.pdf');
  });

  test('presets, step ordering and removal work from the keyboard', async ({ page }) => {
    await openWorkflow(page);
    const preset = page.getByRole('combobox', { name: 'Workflow preset' });
    await preset.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page.locator('.workflow-step h3')).toHaveText(['Merge PDF', 'Page numbers']);
    await page.getByRole('button', { name: 'Move step 2 up', exact: true }).focus();
    await page.keyboard.press('Space');
    await expect(page.locator('.workflow-step h3')).toHaveText(['Page numbers', 'Merge PDF']);
    await page
      .locator('.workflow-step')
      .first()
      .getByRole('button', { name: 'Remove step' })
      .focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.workflow-step h3')).toHaveText(['Merge PDF']);
    await page.getByRole('button', { name: 'New workflow', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.workflow-step')).toHaveCount(0);
  });

  test('merges, reverses and numbers real PDFs in order without private network data', async ({
    page,
    context,
  }) => {
    const network = await watchNetwork(context);
    await installEgressTrap(context);
    await trackToolOutputUrls(page);
    await openWorkflow(page);
    await page.getByRole('combobox', { name: 'Workflow preset' }).selectOption('combine-number');
    await page
      .getByRole('combobox', { name: 'Next step', exact: true })
      .selectOption('reverse-pdf-pages');
    await page.getByRole('button', { name: 'Add step', exact: true }).click();
    await page.getByRole('button', { name: 'Move step 3 up', exact: true }).click();
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles([
        pdfFile(
          'PRIVATE_FLOW_ALPHA.pdf',
          await createTextPdf(['PRIVATE_FLOW_A', 'PRIVATE_FLOW_B']),
        ),
        pdfFile('PRIVATE_FLOW_BETA.pdf', await createTextPdf(['PRIVATE_FLOW_C'])),
      ]);
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Workflow complete.');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result 1', exact: true }).click(),
    ]);
    const output = (await download.path())!;
    const text = await readPdfText(output);
    expect(text).toHaveLength(3);
    for (const [index, marker] of [
      'PRIVATE_FLOW_C',
      'PRIVATE_FLOW_B',
      'PRIVATE_FLOW_A',
    ].entries()) {
      expect(text[index]).toContain(marker);
      expect(text[index]).toMatch(new RegExp(`\\b${index + 1}$`));
    }
    const independent = execFileSync('pdftotext', [output, '-'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    expect(independent.indexOf('PRIVATE_FLOW_C')).toBeLessThan(
      independent.indexOf('PRIVATE_FLOW_B'),
    );
    expect(independent.indexOf('PRIVATE_FLOW_B')).toBeLessThan(
      independent.indexOf('PRIVATE_FLOW_A'),
    );
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_FLOW');
    expect((await readTrap(page)).filter((event) => event.detail.includes('PRIVATE_FLOW'))).toEqual(
      [],
    );
    expect(
      await page.evaluate(() => localStorage.getItem('kitolune-workflow-recipes-v1')),
    ).toBeNull();
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.screenshot({ path: '.bench/workflow-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: '.bench/workflow-mobile.png', fullPage: true });
    expect(
      (await new AxeBuilder({ page }).include('.workflow-builder').analyze()).violations,
    ).toEqual([]);
    await page.getByRole('button', { name: 'New workflow', exact: true }).click();
    expect(
      await page.evaluate(
        () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
      ),
    ).toBe(0);
  });

  test('rotates then splits into independently readable ZIP parts', async ({ page }, info) => {
    await openWorkflow(page);
    await page.getByRole('combobox', { name: 'Workflow preset' }).selectOption('turn-split');
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles(pdfFile('split.pdf', await createTextPdf(['SPLIT_A', 'SPLIT_B'])));
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result 1', exact: true }).click(),
    ]);
    const parts = JSON.parse(
      execFileSync(
        'python',
        [
          '-c',
          'import zipfile,json,base64,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps([base64.b64encode(z.read(i)).decode() for i in z.infolist()]))',
          (await download.path())!,
        ],
        { encoding: 'utf8', windowsHide: true },
      ),
    ) as string[];
    expect(parts).toHaveLength(2);
    for (const [index, encoded] of parts.entries()) {
      const bytes = Buffer.from(encoded, 'base64');
      const destination = info.outputPath(`part-${index}.pdf`);
      await writeFile(destination, bytes);
      expect(await readPdfText(destination)).toEqual([`SPLIT_${index ? 'B' : 'A'}`]);
      expect((await PDFDocument.load(bytes)).getPage(0).getRotation().angle).toBe(90);
    }
  });

  test('runs a batch through extract, delete and watermark settings', async ({ page }) => {
    await openWorkflow(page);
    await importSteps(page, [
      {
        id: 'keep',
        toolId: 'extract-pdf-pages',
        inputFrom: ['$input'],
        options: { pages: '3,1-2' },
      },
      { id: 'remove', toolId: 'delete-pdf-pages', inputFrom: ['keep'], options: { pages: '2' } },
      {
        id: 'stamp',
        toolId: 'watermark-pdf',
        inputFrom: ['remove'],
        options: { text: 'DRAFT', opacity: 0.2, position: 'center', angle: 30, pages: 'all' },
      },
    ]);
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles([
        pdfFile('one.pdf', await createTextPdf(['A', 'B', 'C'])),
        pdfFile('two.pdf', await createTextPdf(['D', 'E', 'F'])),
      ]);
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    for (const [index, markers] of [
      ['C', 'B'],
      ['F', 'E'],
    ].entries()) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('link', { name: `Download result ${index + 1}`, exact: true }).click(),
      ]);
      const text = await readPdfText((await download.path())!);
      expect(text).toHaveLength(2);
      for (const [pageIndex, marker] of markers.entries()) {
        expect(text[pageIndex]).toContain(marker);
        expect(text[pageIndex]).toContain('DRAFT');
      }
    }
  });

  test('recipes export, import, save explicitly and delete without saving source files', async ({
    page,
  }) => {
    await openWorkflow(page);
    await page.getByRole('combobox', { name: 'Workflow preset' }).selectOption('combine-number');
    await page.getByRole('textbox', { name: 'Recipe name', exact: true }).fill('Reusable flow');
    await page.getByRole('button', { name: 'Export recipe', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download recipe JSON', exact: true }).click(),
    ]);
    const text = await readFile((await download.path())!, 'utf8');
    expect(JSON.parse(text).workflow.name).toBe('Reusable flow');
    await page.getByRole('button', { name: 'Save recipe on this device', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Recipe saved');
    await page.reload();
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    await page.getByRole('button', { name: 'Load recipe Reusable flow', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Recipe name', exact: true })).toHaveValue(
      'Reusable flow',
    );
    await expect(page.locator('.workflow-files li')).toHaveCount(0);
    await page.getByRole('button', { name: 'New workflow', exact: true }).click();
    await page.getByLabel('Import recipe', { exact: true }).setInputFiles({
      name: 'flow.json',
      mimeType: 'application/json',
      buffer: Buffer.from(text),
    });
    await expect(page.getByRole('textbox', { name: 'Recipe name', exact: true })).toHaveValue(
      'Reusable flow',
    );
    const damaged = JSON.parse(text);
    damaged.workflow.name = 'Damaged';
    await page.getByLabel('Import recipe', { exact: true }).setInputFiles({
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(damaged)),
    });
    await expect(page.locator('.workflow-builder').getByRole('alert')).toContainText('checksum');
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    await page.getByRole('button', { name: 'Delete recipe Reusable flow', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Load recipe Reusable flow', exact: true }),
    ).toHaveCount(0);
  });

  test('corrupt and encrypted inputs stop the chain without a download', async ({ page }) => {
    await openWorkflow(page);
    await importSteps(page, [
      {
        id: 'turn',
        toolId: 'rotate-pdf',
        inputFrom: ['$input'],
        options: { degrees: 90, pages: 'all' },
      },
    ]);
    for (const buffer of [Buffer.from('%PDF-broken'), Buffer.from(createEncryptedMarkerPdf())]) {
      await page
        .locator('.workflow-input input[type=file]')
        .setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer });
      await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
      await expect(page.locator('.workflow-builder').getByRole('alert')).toBeVisible();
      await expect(page.getByRole('link', { name: /^Download result/ })).toHaveCount(0);
      await expect(page.getByRole('status')).toContainText('No partial result');
    }
  });

  test('compression never grows the result or removes selectable text', async ({ page }) => {
    await openWorkflow(page);
    await importSteps(page, [
      { id: 'compress', toolId: 'compress-pdf', inputFrom: ['$input'], options: {} },
    ]);
    const source = await createTextPdf(['COMPRESS_WORKFLOW']);
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles(pdfFile('small.pdf', source));
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result 1', exact: true }).click(),
    ]);
    expect((await readFile((await download.path())!)).byteLength).toBeLessThanOrEqual(
      source.byteLength,
    );
    expect(await readPdfText((await download.path())!)).toEqual(['COMPRESS_WORKFLOW']);
  });

  test('cancellation releases a pending worker, drops partial output and allows retry', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const NativeWorker = window.Worker;
      const state = window as unknown as { workflowWorkerCount: number };
      state.workflowWorkerCount = 0;
      window.Worker = class extends NativeWorker {
        constructor(url: string | URL, options?: WorkerOptions) {
          const wrapped = URL.createObjectURL(
            new Blob(
              [
                `import ${JSON.stringify(String(url))}; const send = self.postMessage.bind(self); self.postMessage = (message, transfer) => message.type === 'result' ? setTimeout(() => send(message, transfer), 1200) : send(message, transfer);`,
              ],
              { type: 'text/javascript' },
            ),
          );
          super(wrapped, options);
          state.workflowWorkerCount++;
          const terminate = this.terminate.bind(this);
          let closed = false;
          this.terminate = () => {
            if (!closed) {
              closed = true;
              state.workflowWorkerCount--;
              URL.revokeObjectURL(wrapped);
              terminate();
            }
          };
        }
      };
    });
    await openWorkflow(page);
    await importSteps(page, [
      {
        id: 'turn',
        toolId: 'rotate-pdf',
        inputFrom: ['$input'],
        options: { degrees: 90, pages: 'all' },
      },
      { id: 'reverse', toolId: 'reverse-pdf-pages', inputFrom: ['turn'], options: {} },
    ]);
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles(pdfFile('cancel.pdf', await createTextPdf(['CANCEL_A', 'CANCEL_B'])));
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { workflowWorkerCount: number }).workflowWorkerCount,
        ),
      )
      .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Cancel workflow', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Workflow cancelled.');
    expect(
      await page.evaluate(
        () => (window as unknown as { workflowWorkerCount: number }).workflowWorkerCount,
      ),
    ).toBe(0);
    await expect(page.getByRole('link', { name: /^Download result/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Workflow complete.');
    expect(
      await page.evaluate(
        () => (window as unknown as { workflowWorkerCount: number }).workflowWorkerCount,
      ),
    ).toBe(0);
  });
});

test('a prepared workflow runs after offline reload with original files reselected', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Windows WebKit cannot exercise service-worker offline reload.',
  );
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.goto('/workflows/');
    await expect(page.getByText('Tools ready on this device', { exact: true })).toBeVisible();
    await importSteps(page, [
      {
        id: 'turn',
        toolId: 'rotate-pdf',
        inputFrom: ['$input'],
        options: { degrees: 180, pages: 'all' },
      },
    ]);
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles(pdfFile('offline.pdf', await createTextPdf(['OFFLINE_WORKFLOW'])));
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result 1', exact: true }).click(),
    ]);
    const bytes = await readFile((await download.path())!);
    expect((await PDFDocument.load(bytes)).getPage(0).getRotation().angle).toBe(180);
    expect(await readPdfText((await download.path())!)).toEqual(['OFFLINE_WORKFLOW']);
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Workflow builder', exact: true }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
