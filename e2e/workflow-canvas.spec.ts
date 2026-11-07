import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
import { PDFDocument } from 'pdf-lib';
import { test, expect, type Page } from '@playwright/test';
import {
  createTextPdf,
  pdfFile,
  watchNetwork,
  readPdfText,
  installEgressTrap,
  readTrap,
  waitForOfflineCore,
} from './support';

const node = (page: Page, title: string) =>
  page
    .locator('.react-flow__node')
    .filter({ has: page.getByRole('button', { name: new RegExp(`^${title}\\b`) }) });
async function open(page: Page) {
  await page.goto('/workflows/');
  await expect(page.getByRole('button', { name: 'Canvas view', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.react-flow')).toBeVisible();
  await page.getByRole('button', { name: 'Prepare local tools', exact: true }).click();
  await expect(page.getByText('Tools ready on this device', { exact: true })).toBeVisible();
}
async function add(page: Page, _toolId: string, title: string) {
  await page
    .locator('.workflow-palette')
    .getByRole('button', { name: new RegExp(`^${title}\\b`) })
    .click();
  await expect(node(page, title)).toBeVisible();
}
async function input(page: Page, title: string, index: number, source: string) {
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await node(page, title).getByRole('button').click();
  await page.getByLabel(`Input source for step ${index}`, { exact: true }).selectOption(source);
  await page.getByRole('button', { name: 'Connect input', exact: true }).focus();
  await page.keyboard.press('Enter');
}

test('workflow opens as a full-height palette, canvas and inspector workspace', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/workflows/');
  await expect(page.locator('.react-flow')).toBeVisible();
  const palette = await page.getByRole('complementary', { name: 'Step palette' }).boundingBox();
  const canvas = await page.locator('.workflow-canvas-stage').boundingBox();
  const inspector = await page
    .getByRole('complementary', { name: 'Workflow inspector' })
    .boundingBox();
  expect(palette!.x).toBeLessThan(canvas!.x);
  expect(canvas!.x + canvas!.width).toBeLessThanOrEqual(inspector!.x + 1);
  expect(canvas!.height).toBeGreaterThan(650);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1)).toBe(
    true,
  );
  await page.getByRole('searchbox', { name: 'Search steps' }).fill('rotate');
  await expect(page.locator('.workflow-palette [data-hover-row]')).toHaveCount(1);
  await page.locator('[data-tooltip="Add Rotate PDF"]').click();
  await expect(page.getByRole('heading', { name: 'Rotate PDF', exact: true })).toBeVisible();
  await expect(page.getByLabel('Input source for step 1', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Prepare local tools', exact: true }),
  ).toBeVisible();
  await expect(node(page, 'Download')).toHaveCount(0);
  await page.getByLabel('Input source for step 1', { exact: true }).selectOption('$input');
  await page.getByRole('button', { name: 'Connect input', exact: true }).click();
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await node(page, 'Download').getByRole('button').click();
  await expect(page.getByRole('heading', { name: 'Downloads', exact: true })).toBeVisible();
  await expect(page.locator('.workflow-output')).toContainText('only after every step succeeds');
  await page.getByRole('button', { name: 'Inputs (0)', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your PDFs', exact: true })).toBeVisible();
  await page.screenshot({ path: '.bench/workflow-workspace.png', fullPage: true });
});

test('steps drag in from the palette and the right-click menu edits the graph', async ({
  page,
  browserName,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/workflows/');
  await expect(page.locator('.react-flow')).toBeVisible();
  const step = page.locator('.workflow-palette li', { hasText: 'Rotate PDF' });
  // Windows WebKit replaces custom drag data after dragstart, so real Safari drag is untested.
  if (browserName === 'webkit') await step.getByRole('button').click();
  else await step.dragTo(page.locator('.react-flow__pane'), { targetPosition: { x: 500, y: 420 } });
  await expect(node(page, 'Rotate PDF')).toBeVisible();

  await node(page, 'Rotate PDF').locator('.workflow-node-body').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Duplicate step', exact: true }).click();
  await expect(page.locator('.workflow-node[data-kind=operation]')).toHaveCount(2);

  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 300, y: 560 } });
  await expect(page.getByRole('menu', { name: 'Workflow actions' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 300, y: 560 } });
  await page.getByRole('menuitem', { name: 'Reverse pages', exact: true }).click();
  await expect(node(page, 'Reverse pages')).toBeVisible();

  await node(page, 'Reverse pages').locator('.workflow-node-body').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Delete step', exact: true }).click();
  await expect(node(page, 'Reverse pages')).toHaveCount(0);
  await expect(page.locator('.workflow-node[data-kind=operation]')).toHaveCount(2);
});

test('node additions and recipe edits preserve the chosen zoom', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/workflows/');
  const zoom = page.getByRole('combobox', { name: 'Canvas zoom', exact: true });
  await expect(zoom).toHaveValue('115');
  await zoom.selectOption('75');
  await page.locator('[data-tooltip="Add Rotate PDF"]').click();
  await expect(node(page, 'Rotate PDF')).toBeVisible();
  await expect(zoom).toHaveValue('75');
  await page.locator('[data-tooltip="Add Reverse pages"]').click();
  await expect(node(page, 'Reverse pages')).toBeVisible();
  await expect(zoom).toHaveValue('75');
  await page.getByRole('textbox', { name: 'Recipe name', exact: true }).fill('Keep my view');
  await expect(zoom).toHaveValue('75');
  await page.getByRole('button', { name: 'Fit', exact: true }).click();
  await expect(zoom).not.toHaveValue('75');
});

test.describe('visual workflow editor', () => {
  test.use({ serviceWorkers: 'block' });
  test('connects ports with the mouse, drags nodes and retains edges in a recipe', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 1100 });
    await open(page);
    await page.getByRole('combobox', { name: 'Workflow preset' }).selectOption('combine-number');
    await node(page, 'Page numbers').getByRole('button').click();
    await page.getByRole('button', { name: 'Disconnect input 1 from step 2', exact: true }).click();
    await expect(page.locator('.workflow-recipe [role=alert]')).toContainText('Connect an input');
    const from = await node(page, 'Merge PDF').locator('.react-flow__handle.source').boundingBox();
    const to = await node(page, 'Page numbers').locator('.react-flow__handle.target').boundingBox();
    await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
    await page.mouse.down();
    await page.mouse.move(to!.x + to!.width / 2, to!.y + to!.height / 2, { steps: 15 });
    await page.mouse.up();
    await expect(page.locator('.workflow-recipe [role=alert]')).toHaveCount(0);
    const before = await node(page, 'Merge PDF').getAttribute('style');
    const grip = await node(page, 'Merge PDF').locator('.workflow-node-body').boundingBox();
    await page.mouse.move(grip!.x + grip!.width / 2, grip!.y + grip!.height / 2);
    await page.mouse.down();
    await page.mouse.move(grip!.x + grip!.width / 2, grip!.y + grip!.height / 2 + 65, {
      steps: 12,
    });
    await page.mouse.up();
    await expect(node(page, 'Merge PDF')).not.toHaveAttribute('style', before!);
    await page.getByRole('button', { name: 'Export recipe', exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download recipe JSON', exact: true }).click(),
    ]);
    const recipe = JSON.parse(await readFile((await download.path())!, 'utf8'));
    expect(recipe.workflow.steps[1].inputFrom).toEqual([recipe.workflow.steps[0].id]);
    expect(recipe.workflow).not.toHaveProperty('nodes');
    await page.locator('.workflow-workspace-toolbar').scrollIntoViewIfNeeded();
    await page.screenshot({ path: '.bench/workflow-canvas-desktop.png', fullPage: true });
    expect(
      (await new AxeBuilder({ page }).include('.workflow-builder').analyze()).violations,
    ).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('[data-tooltip="Dark theme"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(
      (await new AxeBuilder({ page }).include('.workflow-builder').analyze()).violations,
    ).toEqual([]);
    await page.screenshot({ path: '.bench/workflow-canvas-dark.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Steps view', exact: true }).click();
    await expect(page.locator('.workflow-step h3')).toHaveText(['Merge PDF', 'Page numbers']);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
  });

  test('branches, merges in input order, rejects a cycle and produces independently readable local PDF output', async ({
    page,
    context,
  }) => {
    const network = await watchNetwork(context);
    await installEgressTrap(context);
    await open(page);
    await add(page, 'rotate-pdf', 'Rotate PDF');
    const rotateId = (await node(page, 'Rotate PDF').getAttribute('data-id'))!;
    await input(page, 'Rotate PDF', 1, '$input');
    await add(page, 'reverse-pdf-pages', 'Reverse pages');
    const reverseId = (await node(page, 'Reverse pages').getAttribute('data-id'))!;
    await input(page, 'Reverse pages', 2, '$input');
    await add(page, 'merge-pdf', 'Merge PDF');
    const mergeId = (await node(page, 'Merge PDF').getAttribute('data-id'))!;
    await input(page, 'Merge PDF', 3, rotateId);
    await input(page, 'Merge PDF', 3, reverseId);
    await input(page, 'Rotate PDF', 1, mergeId);
    await expect(page.locator('.workflow-builder').getByRole('alert')).toContainText('cycle');
    await page
      .locator('.workflow-input input[type=file]')
      .setInputFiles(
        pdfFile('PRIVATE_GRAPH.pdf', await createTextPdf(['PRIVATE_GRAPH_A', 'PRIVATE_GRAPH_B'])),
      );
    await page.getByRole('button', { name: 'Run workflow', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Workflow complete.');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result 1', exact: true }).click(),
    ]);
    const path = (await download.path())!;
    expect(await readPdfText(path)).toEqual([
      'PRIVATE_GRAPH_A',
      'PRIVATE_GRAPH_B',
      'PRIVATE_GRAPH_B',
      'PRIVATE_GRAPH_A',
    ]);
    expect(
      (await PDFDocument.load(await readFile(path))).getPages().map((p) => p.getRotation().angle),
    ).toEqual([90, 90, 0, 0]);
    const independent = execFileSync('pdftotext', [path, '-'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    expect(independent.match(/PRIVATE_GRAPH_[AB]/g)).toEqual([
      'PRIVATE_GRAPH_A',
      'PRIVATE_GRAPH_B',
      'PRIVATE_GRAPH_B',
      'PRIVATE_GRAPH_A',
    ]);
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_GRAPH');
    expect((await readTrap(page)).filter((e) => e.detail.includes('PRIVATE_GRAPH'))).toEqual([]);
    await expect(page.locator('.workflow-node[data-kind=operation][data-state=done]')).toHaveCount(
      3,
    );
    await page.getByRole('button', { name: 'Save recipe on this device', exact: true }).click();
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    await expect(page.locator('.workflow-saved-list')).toBeVisible();
    const saved = await page.evaluate(() => localStorage.getItem('kitolune-workflow-recipes-v1'));
    expect(saved).not.toContain('PRIVATE_GRAPH');
    expect(JSON.parse(JSON.parse(saved!)[0]).workflow.steps[2].inputFrom).toEqual([
      rotateId,
      reverseId,
    ]);
    await page.reload();
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    await page.locator('.workflow-saved-list li').first().getByRole('button').first().click();
    await expect(page.locator('.workflow-node[data-kind=operation]')).toHaveCount(3);
    await page.getByRole('button', { name: 'Steps view', exact: true }).click();
    await expect(page.locator('.workflow-step')).toHaveCount(3);
  });
});

test('canvas loads after prepared offline reload without fetching external resources', async ({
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
    await expect(page.locator('.react-flow')).toBeVisible();
    await page.getByRole('combobox', { name: 'Workflow preset' }).selectOption('turn-split');
    await expect(node(page, 'Rotate PDF')).toBeVisible();
    await expect(node(page, 'Split PDF')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});
