// Copies the self-hosted OCR engine into public/ocr so no CDN is ever contacted.
// Tesseract.js and its core are Apache-2.0; the English LSTM model (tessdata_best, integer)
// is Apache-2.0, packaged by @tesseract.js-data/eng (MIT).
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const require = createRequire(resolve(root, 'apps/web/package.json'));
const tesseract = dirname(require.resolve('tesseract.js/package.json'));
const core = dirname(require.resolve('tesseract.js-core/package.json'));
const data = dirname(require.resolve('@tesseract.js-data/eng/package.json'));
const out = resolve(root, 'apps/web/public/ocr');
await mkdir(resolve(out, 'core'), { recursive: true });
await mkdir(resolve(out, 'lang'), { recursive: true });
await copyFile(resolve(tesseract, 'dist/worker.min.js'), resolve(out, 'worker.min.js'));
for (const variant of ['', '-simd', '-relaxedsimd'])
  await copyFile(
    resolve(core, `tesseract-core${variant}-lstm.wasm.js`),
    resolve(out, `core/tesseract-core${variant}-lstm.wasm.js`),
  );
await copyFile(
  resolve(data, '4.0.0_best_int/eng.traineddata.gz'),
  resolve(out, 'lang/eng.traineddata.gz'),
);
const version = async (dir) =>
  JSON.parse(await readFile(resolve(dir, 'package.json'), 'utf8')).version;
await writeFile(
  resolve(out, 'THIRD_PARTY.txt'),
  [
    `===== Tesseract.js ${await version(tesseract)} (Apache-2.0) =====`,
    await readFile(resolve(tesseract, 'LICENSE.md'), 'utf8').catch(() =>
      readFile(resolve(tesseract, 'LICENSE'), 'utf8'),
    ),
    `===== Tesseract.js-core ${await version(core)} (Apache-2.0; includes Tesseract and Leptonica) =====`,
    await readFile(resolve(core, 'LICENSE'), 'utf8'),
    `===== English model: tessdata_best eng.traineddata, integer build (Apache-2.0) =====`,
    'https://github.com/tesseract-ocr/tessdata_best — packaged by @tesseract.js-data/eng (MIT).',
    '',
  ].join('\n'),
);
console.log('OCR engine copied to public/ocr.');
