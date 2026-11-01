// Copies same-origin engine assets into apps/web/public before a build.
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, stat } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'apps/web');
const require = createRequire(path.join(web, 'package.json'));

const wasmSource = require.resolve('@embedpdf/pdfium/pdfium.wasm');
const wasmTarget = path.join(web, 'public/pdfium/pdfium.wasm');

await mkdir(path.dirname(wasmTarget), { recursive: true });
await copyFile(wasmSource, wasmTarget);
const bytes = await readFile(wasmTarget);
const { size } = await stat(wasmTarget);
const sha256 = createHash('sha256').update(bytes).digest('hex');
console.log(`pdfium.wasm copied: ${size} bytes, sha256 ${sha256}`);
