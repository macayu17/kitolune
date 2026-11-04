import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { build } from '../../node_modules/esbuild/lib/main.js';

const base = resolve(import.meta.dirname, '../../.bench/ai-feasibility');
const root = resolve(base, 'public');
const packages = [
  [
    'transformers',
    'https://registry.npmjs.org/@huggingface/transformers/-/transformers-4.3.2.tgz',
    'V3+dqf3iWlRYJ9I9GreM3zGQd0lAXnnoPeddmkOQYWAEE4l/+Fi6p7tx/qVUJlKQgLXGim2W76rTOzz+eC0i7g==',
    ['package/dist/transformers.web.js', 'package/LICENSE', 'package/package.json'],
  ],
  [
    'onnxruntime-web',
    'https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.0-dev.20260914-8d85527a0.tgz',
    'Iy7rtadoBgxS/LLvDr3QW38DB1PNXRnr0GJMcL0TAt7c9qjgVQl83UlGCVyeAnK2InpmW8Uc3PL8XIuqtDeF6g==',
    [
      'package/dist/ort.wasm.min.mjs',
      'package/dist/ort-wasm-simd-threaded.mjs',
      'package/dist/ort-wasm-simd-threaded.wasm',
      'package/package.json',
    ],
  ],
  [
    'onnxruntime-common',
    'https://registry.npmjs.org/onnxruntime-common/-/onnxruntime-common-1.31.0-dev.20260911-2a43ec07e.tgz',
    'gBuF6U32YErKIAt+yD7DeGBpjRxhJ1uJwako6ygjokSZULDU6Pd+KWComX8Tumk1hYVHRxjPj7mdMnD0ryAPOw==',
    ['package/dist/esm', 'package/package.json'],
  ],
];
for (const [name, url, expected, files] of packages) {
  const destination = resolve(base, 'vendor', name);
  const archive = resolve(base, 'vendor', `${name}.tgz`);
  await mkdir(destination, { recursive: true });
  let bytes;
  try {
    bytes = await readFile(archive);
  } catch {
    const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (
    bytes.length > 64 * 1024 * 1024 ||
    createHash('sha512').update(bytes).digest('base64') !== expected
  )
    throw new Error(`Package integrity mismatch: ${name}`);
  await writeFile(archive, bytes);
  execFileSync('tar', ['-xzf', archive, '-C', destination, ...files], { windowsHide: true });
  console.log(`Verified npm archive: ${name}`);
}
const sdk = resolve(base, 'vendor/transformers/package');
const ort = resolve(base, 'vendor/onnxruntime-web/package');
await mkdir(resolve(root, 'runtime'), { recursive: true });
await copyFile(resolve(import.meta.dirname, 'worker.mjs'), resolve(root, 'worker.mjs'));
await build({
  entryPoints: [resolve(sdk, 'dist/transformers.web.js')],
  outfile: resolve(root, 'transformers.mjs'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  alias: {
    'onnxruntime-web/webgpu': resolve(ort, 'dist/ort.wasm.min.mjs'),
    'onnxruntime-common': resolve(base, 'vendor/onnxruntime-common/package/dist/esm/index.js'),
  },
  nodePaths: [resolve(base, 'node_modules/.pnpm/node_modules')],
});
for (const name of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
  await copyFile(resolve(ort, 'dist', name), resolve(root, 'runtime', name));
const manifest = JSON.parse(await readFile(resolve(import.meta.dirname, 'assets.json'), 'utf8'));
const { revision } = manifest;
const evidence = [];
for (const { file, sha256: expected } of manifest.assets) {
  const path = resolve(root, 'models/Xenova/flan-t5-small', file);
  let bytes;
  try {
    bytes = await readFile(path);
  } catch {
    const response = await fetch(
      `https://huggingface.co/Xenova/flan-t5-small/resolve/${revision}/${file}`,
      { signal: AbortSignal.timeout(180000) },
    );
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (expected && expected !== sha256) throw new Error(`Hash mismatch: ${file}`);
  await mkdir(resolve(path, '..'), { recursive: true });
  await writeFile(path, bytes);
  evidence.push({ file, bytes: bytes.length, sha256 });
  console.log(JSON.stringify(evidence.at(-1)));
}
await writeFile(
  resolve(base, 'assets.json'),
  JSON.stringify({ revision, assets: evidence }, null, 2),
);
