import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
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

const csvInput = 'name,place,note\nPRIVATE_CSV,North,"first\nline"\nLin,South,\nLin,South,';
const newCases = [
  {
    id: 'csv-analyzer',
    route: '/data/csv-analyzer/',
    field: 'CSV input',
    expected: 'Data rows: 3\nColumns: 3\nEmpty cells: 2\nRepeated rows: 1',
    extension: 'txt',
  },
  {
    id: 'csv-missing',
    route: '/data/csv-missing/',
    field: 'CSV input',
    expected: 'Data rows: 3\n1. "name": 0 empty\n2. "place": 0 empty\n3. "note": 2 empty',
    extension: 'txt',
  },
  {
    id: 'csv-column-picker',
    route: '/data/csv-column-picker/',
    field: 'CSV input',
    configure: (page: Page) => page.getByLabel('Column numbers, such as 3, 1').fill('3, 1'),
    expected: 'note,name\r\n"first\nline",PRIVATE_CSV\r\n,Lin\r\n,Lin',
    extension: 'csv',
  },
  {
    id: 'csv-merge',
    route: '/data/csv-merge/',
    field: 'First CSV',
    configure: (page: Page) => importCsv(page, 'Second CSV', 'name,place,note\nSam,West,Confirmed'),
    expected:
      'name,place,note\r\nPRIVATE_CSV,North,"first\nline"\r\nLin,South,\r\nLin,South,\r\nSam,West,Confirmed',
    extension: 'csv',
  },
  {
    id: 'csv-delimiter-converter',
    route: '/data/csv-delimiter-converter/',
    field: 'Table input',
    configure: (page: Page) => page.getByLabel('Output delimiter').selectOption('tab'),
    expected:
      'name\tplace\tnote\r\nPRIVATE_CSV\tNorth\t"first\nline"\r\nLin\tSouth\t\r\nLin\tSouth\t',
    extension: 'tsv',
  },
];

async function importCsv(page: Page, field: string, contents: string) {
  const picker = page.getByLabel(`Choose file for ${field}`, { exact: true });
  await expect(picker).toBeEnabled();
  await picker.setInputFiles({
    name: 'PRIVATE_CSV.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(contents),
  });
  await expect(page.getByRole('textbox', { name: field, exact: true })).toHaveValue(contents);
}

async function runCsv(page: Page) {
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Result ready. Your input is unchanged.');
}

for (const { id, route, field, configure, expected, extension } of newCases) {
  test(`${id} opens UTF-8 files and downloads the exact result without egress`, async ({
    page,
    context,
  }) => {
    const network = await watchNetwork(context);
    await page.goto(route);
    await importCsv(page, field, csvInput);
    await configure?.(page);
    await runCsv(page);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('link', { name: 'Download result', exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toBe(`kitolune-${id}.${extension}`);
    expect(await readFile((await download.path())!, 'utf8')).toBe(expected);
    expect(network.external).toEqual([]);
    expect(JSON.stringify(network.requests)).not.toContain('PRIVATE_CSV');
    expect(network.requests.every(({ method }) => method === 'GET')).toBe(true);
    await expect(page.getByRole('textbox', { name: field, exact: true })).toHaveValue(csvInput);
  });
}

test('two CSVs dropped at home open in the same order in Merge CSV files', async ({ page }) => {
  await page.goto('/');
  await page.locator('#drop-anything input[type=file]').setInputFiles([
    { name: 'first.csv', mimeType: 'text/csv', buffer: Buffer.from('name\nLin') },
    { name: 'second.csv', mimeType: 'text/csv', buffer: Buffer.from('name\nAda') },
  ]);
  await page.getByLabel('Suggested tools').getByRole('button', { name: 'Merge CSV files' }).click();
  await expect(page.getByRole('textbox', { name: 'First CSV' })).toHaveValue('name\nLin');
  await expect(page.getByRole('textbox', { name: 'Second CSV' })).toHaveValue('name\nAda');
  await runCsv(page);
  expect(await page.locator('pre.text-preview').textContent()).toBe('name\r\nLin\r\nAda');
});

test('sample data opens with the keyboard on a narrow screen and leaves room for every control', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/data/csv-delimiter-converter/');
  const sample = page.getByRole('button', { name: 'Try sample data' });
  await expect(sample).toBeEnabled();
  await sample.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Table input' })).toHaveValue(/Follow up/);
  await expect(page.getByRole('textbox', { name: 'Table input' })).toBeFocused();
  await expect(sample).toHaveCount(0);
  await runCsv(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  expect((await new AxeBuilder({ page }).include('.tool-panel').analyze()).violations).toEqual([]);
});

test('invalid UTF-8 and mismatched merge headers show errors and allow correction', async ({
  page,
}) => {
  await page.goto('/data/csv-merge/');
  await importCsv(page, 'First CSV', 'name,note\nAda,one');
  await page.getByLabel('Choose file for Second CSV').setInputFiles({
    name: 'invalid.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from([0xc3, 0x28]),
  });
  await expect(page.getByRole('alert').filter({ hasText: 'UTF-8' })).toBeVisible();
  const second = page.getByRole('textbox', { name: 'Second CSV' });
  await expect(second).toHaveValue('');
  await second.fill('note,name\nfirst,Lin');
  await page.getByRole('button', { name: 'Run tool', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'same column names' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Download result' })).toHaveCount(0);
  await second.fill('name,note\nLin,first');
  await runCsv(page);
});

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
          process.platform === 'win32' ? 'python' : 'python3',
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
    for (const { route, field, configure, expected } of newCases) {
      await page.goto(route);
      await importCsv(page, field, csvInput);
      await configure?.(page);
      await runCsv(page);
      expect(await page.locator('pre.text-preview').textContent()).toBe(expected);
    }
  } finally {
    await context.setOffline(false);
  }
});
