import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const temp = path.resolve('.bench/split-fidelity');
const results =
  process.argv[2] ??
  `benchmarks/results/${new Date().toISOString().replace(/[:.]/g, '-')}/split-fidelity`;
await mkdir(temp, { recursive: true });
await mkdir(results, { recursive: true });
await build({
  entryPoints: ['packages/pdf-engine/src/split.ts'],
  outfile: path.join(temp, 'engine.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  logLevel: 'error',
});
const { splitPdfDocument } = await import(pathToFileURL(path.join(temp, 'engine.mjs')).href);
const report = {
  date: new Date().toISOString(),
  cases: [],
  limitations: [
    'Synthetic selected-page appearances only, not interactive form preservation or forensic sanitization.',
    'Poppler 72 DPI CropBox-aware pixel equality; not a complete corpus or browser rendering matrix.',
  ],
};
for (const fixture of [
  'embedded_fonts',
  'acroform',
  'rotated_cropboxes',
  'annotations',
  'scan_100_pages',
]) {
  const source = path.resolve(`benchmarks/fixtures/generated/${fixture}.pdf`);
  const bytes = await readFile(source);
  const metadata = spawnSync('pdfinfo', [source], { encoding: 'utf8', windowsHide: true });
  assert.equal(metadata.status, 0, metadata.stderr);
  const count = Number(metadata.stdout.match(/Pages:\s+(\d+)/)[1]);
  const page = Math.min(count, 2);
  const output = await splitPdfDocument(bytes, { mode: 'ranges', ranges: String(page) });
  const target = path.join(temp, `${fixture}-split.pdf`);
  await writeFile(target, output.bytes);
  const images = [];
  for (const [file, selected, suffix] of [
    [source, page, 'original'],
    [target, 1, 'split'],
  ]) {
    const prefix = path.join(temp, `${fixture}-${suffix}`);
    const render = spawnSync(
      'pdftoppm',
      [
        '-f',
        String(selected),
        '-l',
        String(selected),
        '-singlefile',
        '-cropbox',
        '-r',
        '72',
        '-png',
        file,
        prefix,
      ],
      { encoding: 'utf8', windowsHide: true },
    );
    assert.equal(render.status, 0, render.stderr);
    images.push(prefix + '.png');
  }
  const comparison = spawnSync(
    'python',
    [
      '-c',
      'from PIL import Image,ImageChops; import sys; a=Image.open(sys.argv[1]).convert("RGB"); b=Image.open(sys.argv[2]).convert("RGB"); assert a.size==b.size; assert ImageChops.difference(a,b).getbbox() is None',
      ...images,
    ],
    { encoding: 'utf8', windowsHide: true },
  );
  report.cases.push({
    fixture,
    selectedPage: page,
    sourceSha256: createHash('sha256').update(bytes).digest('hex'),
    outputSha256: createHash('sha256').update(output.bytes).digest('hex'),
    identicalPixels: comparison.status === 0,
    error: comparison.stderr || null,
  });
}
let encryptedRefused = false;
try {
  await splitPdfDocument(await readFile('benchmarks/fixtures/generated/encrypted_aes256.pdf'), {
    mode: 'pages',
  });
} catch (error) {
  encryptedRefused = error.code === 'encrypted';
}
report.encryptedAes256Refused = encryptedRefused;
await writeFile(path.join(results, 'fidelity.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report));
assert(
  encryptedRefused && report.cases.every((result) => result.identicalPixels),
  'Split fidelity gate failed.',
);
