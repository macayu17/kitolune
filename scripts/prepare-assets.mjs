// Copies same-origin engine assets into apps/web/public before a build.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'apps/web');
const require = createRequire(path.join(web, 'package.json'));

const wasmSource = require.resolve('@embedpdf/pdfium/pdfium.wasm');
for (const folder of ['pdfium', 'workers']) {
  const directory = path.join(web, 'public', folder);
  await mkdir(directory, { recursive: true });
  for (const name of await readdir(directory)) {
    if (
      /^(?:pdfium(?:\.[a-f0-9]{16})?\.wasm|(?:merge|studio|string|image|archive|codes)(?:\.[a-f0-9]{16})?\.worker\.js)$/.test(
        name,
      )
    )
      await unlink(path.join(directory, name));
  }
}
const bytes = await readFile(wasmSource);
const sha256 = createHash('sha256').update(bytes).digest('hex');
const wasm = `/pdfium/pdfium.${sha256.slice(0, 16)}.wasm`;
await mkdir(path.join(web, 'public/pdfium'), { recursive: true });
await writeFile(path.join(web, 'public', wasm), bytes);
await writeFile(path.join(web, 'public/engine-assets.json'), JSON.stringify({ wasm }));
const notices = [
  ['EmbedPDF PDFium binding (MIT)', path.join(web, 'node_modules/@embedpdf/pdfium/LICENSE')],
  ['PDFium and bundled components', path.join(web, 'node_modules/@embedpdf/pdfium/LICENSE.pdfium')],
  ['Paper Mono font (SIL Open Font License)', path.join(web, 'src/fonts/PaperMono-OFL.txt')],
  ['Doto font (SIL Open Font License)', path.join(web, 'src/fonts/Doto-OFL.txt')],
  ['shadcn/ui navigation patterns (MIT)', path.join(web, 'src/licenses/shadcn-MIT.txt')],
  ['Origin UI navbar composition (MIT)', path.join(web, 'src/licenses/origin-MIT.txt')],
  ['bwip-js and BWIPP (MIT)', path.join(web, 'src/licenses/bwip-js-MIT.txt')],
  ['OCR-B font permission (Norbert Schwarz)', path.join(web, 'src/licenses/OCR-B-permission.txt')],
  ['pdf-lib (MIT)', path.join(path.dirname(require.resolve('pdf-lib/package.json')), 'LICENSE.md')],
];
await mkdir(path.join(web, 'public/licenses'), { recursive: true });
await writeFile(
  path.join(web, 'public/licenses/NOTICE.txt'),
  'Additional dependency license texts: /licenses/THIRD_PARTY.txt\n\n' +
    (
      await Promise.all(
        notices.map(async ([name, file]) => `${name}\n\n${await readFile(file, 'utf8')}`),
      )
    ).join('\n\n----------------\n\n'),
);
console.log(`pdfium.wasm copied: ${bytes.length} bytes, sha256 ${sha256}`);
