import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { trackToolOutputUrls, waitForOfflineCore, watchNetwork } from './support';

test.beforeEach(async ({ page }) => trackToolOutputUrls(page));

const cases = [
  [
    'csv-to-json',
    'name,note\r\n"PRIVATE_CSV, Ada","a""b\nc"',
    JSON.stringify([{ name: 'PRIVATE_CSV, Ada', note: 'a"b\nc' }], null, 2),
    'json',
  ],
  [
    'json-to-csv',
    JSON.stringify([
      { name: 'PRIVATE_CSV, Ada', note: 'a"b\nc' },
      { name: 'Lin', added: 3 },
    ]),
    'name,note,added\r\n"PRIVATE_CSV, Ada","a""b\nc",\r\nLin,,3',
    'csv',
  ],
  ['csv-to-tsv', 'name,note\nPRIVATE_CSV,"a,b\tc"', 'name\tnote\r\nPRIVATE_CSV\t"a,b\tc"', 'tsv'],
  ['tsv-to-csv', 'name\tnote\nPRIVATE_CSV\ta,b', 'name,note\r\nPRIVATE_CSV,"a,b"', 'csv'],
  [
    'csv-formatter',
    'name,note\n PRIVATE_CSV ," a,b "',
    'name,note\r\n PRIVATE_CSV ," a,b "',
    'csv',
  ],
  ['csv-validator', 'name,note\nPRIVATE_CSV,"a,b"', 'Valid CSV, 1 data rows and 2 columns.', 'txt'],
  [
    'csv-duplicate-rows',
    'a,b\nPRIVATE_CSV,"x\ny"\nPRIVATE_CSV,"x\ny"',
    'a,b\r\nPRIVATE_CSV,"x\ny"',
    'csv',
  ],
  [
    'csv-sort-filter',
    'name,note\nZed,z\n"PRIVATE_CSV, Ada","two\nlines"',
    'name,note\r\n"PRIVATE_CSV, Ada","two\nlines"\r\nZed,z',
    'csv',
  ],
] as const;

test('tool input waits for hydration so early typing cannot be silently lost', async ({ page }) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(/\/_next\/static\/chunks\/.*\.js$/, async (route) => {
    await held;
    await route.continue().catch(() => undefined);
  });
  try {
    await page.goto('/data/csv-to-json/', { waitUntil: 'commit' });
    await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Run tool', exact: true })).toBeDisabled();
  } finally {
    release();
  }
  await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toBeEnabled();
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('a,b\n1,2');
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
});

for (const [id, input, expected, extension] of cases) {
  test(`${id} produces the expected downloadable output privately`, async ({ page, context }) => {
    const network = await watchNetwork(context);
    await page.goto(`/data/${id}/`);
    await page.getByRole('textbox', { name: 'Input', exact: true }).fill(input);
    const stagedInput = await page
      .getByRole('textbox', { name: 'Input', exact: true })
      .inputValue();
    await page.getByRole('button', { name: 'Run tool', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
    await expect(page.locator('pre.text-preview')).toHaveText(expected);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`kitolune-${id}.${extension}`);
    const contents = await readFile((await download.path())!, 'utf8');
    expect(contents).toBe(expected);
    if (id === 'json-to-csv') {
      const parsed = JSON.parse(
        execFileSync(
          'python',
          [
            '-c',
            'import csv,io,json,sys; print(json.dumps(list(csv.reader(io.StringIO(sys.stdin.read(), newline="")))))',
          ],
          { input: contents, encoding: 'utf8' },
        ),
      );
      expect(parsed).toEqual([
        ['name', 'note', 'added'],
        ['PRIVATE_CSV, Ada', 'a"b\nc', ''],
        ['Lin', '', '3'],
      ]);
    }
    await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toHaveValue(
      stagedInput,
    );
    await page.getByRole('textbox', { name: 'Input', exact: true }).fill('changed');
    await expect(page.getByRole('link', { name: 'Download result', exact: true })).toHaveCount(0);
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
        ),
      )
      .toBe(0);
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_CSV');
    expect(network.requests.every((request) => request.method === 'GET')).toBe(true);
  });
}

test('malformed CSV reports a useful error and never offers a damaged download', async ({
  page,
}) => {
  await page.goto('/data/csv-to-json/');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('a,a\n1,2');
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'unique' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download result', exact: true })).toHaveCount(0);
});

test('an expensive regex runs off the main thread and can be cancelled', async ({ page }) => {
  await page.goto('/developer/regex-tester/');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('a'.repeat(38) + '!');
  await page.getByRole('textbox', { name: 'Pattern', exact: true }).fill('(a+)+$');
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Processing locally…');
  await page.getByRole('button', { name: 'Cancel processing', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Cancelled. Your input is unchanged.');
  await expect(page.getByRole('button', { name: 'Run tool', exact: true })).toBeEnabled();
  await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toHaveValue(
    'a'.repeat(38) + '!',
  );
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { activeToolUrls: Set<string> }).activeToolUrls.size,
      ),
    )
    .toBe(0);
});

test('CSV transforms work offline after the verified local pack is installed', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'Service workers are unavailable in this Windows WebKit runtime.',
  );
  await page.goto('/');
  await waitForOfflineCore(page);
  await context.setOffline(true);
  try {
    await page.goto('/data/csv-to-json/');
    await page.getByRole('textbox', { name: 'Input', exact: true }).fill('name,note\nAda,"x,y"');
    await page.getByRole('button', { name: 'Run tool', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
    expect(JSON.parse((await page.locator('pre.text-preview').textContent())!)).toEqual([
      { name: 'Ada', note: 'x,y' },
    ]);
  } finally {
    await context.setOffline(false);
  }
});
