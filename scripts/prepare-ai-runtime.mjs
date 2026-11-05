import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';

const packages = [
  [
    'transformers',
    '4.3.2',
    'https://registry.npmjs.org/@huggingface/transformers/-/transformers-4.3.2.tgz',
    'V3+dqf3iWlRYJ9I9GreM3zGQd0lAXnnoPeddmkOQYWAEE4l/+Fi6p7tx/qVUJlKQgLXGim2W76rTOzz+eC0i7g==',
  ],
  [
    'onnxruntime-web',
    '1.31.1',
    'https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.1.tgz',
    '5GeH+bWQ+HxM10z7erGlsWqryrwMbSvm/1tkIsKTT48g0fI19VXVVC435t4t7VsPdSQeS7NmuZPXrQ73k82URw==',
  ],
  [
    'onnxruntime-common',
    '1.31.1',
    'https://registry.npmjs.org/onnxruntime-common/-/onnxruntime-common-1.31.1.tgz',
    'F+nnYNiQtmNJ95V6R/isBJqiVpdANCrsMEg1OaF+Bkbl3GAtzWLR7Ng17Ld0QtYtYJyotOHPJzOQn1Y6PLZjpg==',
  ],
];

export async function prepareAiRuntime(destination) {
  const cache = resolve(import.meta.dirname, '../.bench/ai-runtime-v1');
  await mkdir(destination, { recursive: true });
  const notices = [];
  for (const [name, version, url, integrity] of packages) {
    const directory = resolve(cache, name);
    const archive = resolve(cache, `${name}.tgz`);
    await mkdir(directory, { recursive: true });
    let bytes;
    try {
      bytes = await readFile(archive);
    } catch {
      const response = await fetch(url, { signal: AbortSignal.timeout(180000) });
      if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
      bytes = Buffer.from(await response.arrayBuffer());
    }
    if (
      bytes.length > 128 * 1024 * 1024 ||
      createHash('sha512').update(bytes).digest('base64') !== integrity
    )
      throw new Error(`Runtime package integrity mismatch: ${name}`);
    await writeFile(archive, bytes);
    const listing = execFileSync('tar', ['-tzf', archive], {
      windowsHide: true,
      encoding: 'utf8',
    }).split(/\r?\n/);
    const legal = listing.filter((name) =>
      /^package\/(?:LICENSE(?:\.txt|\.md)?|ThirdPartyNotices\.txt)$/i.test(name),
    );
    const files =
      name === 'transformers'
        ? ['package/dist/transformers.web.js', 'package/package.json']
        : name === 'onnxruntime-web'
          ? [
              'package/dist/ort.wasm.min.mjs',
              'package/dist/ort-wasm-simd-threaded.mjs',
              'package/dist/ort-wasm-simd-threaded.wasm',
              'package/package.json',
            ]
          : ['package/dist/esm', 'package/package.json'];
    execFileSync('tar', ['-xzf', archive, '-C', directory, ...files, ...legal], {
      windowsHide: true,
    });
    const metadata = JSON.parse(await readFile(resolve(directory, 'package/package.json'), 'utf8'));
    if (metadata.version !== version) throw new Error(`Unexpected package version: ${name}`);
    for (const file of legal)
      notices.push(
        `\n===== ${name} ${version}: ${file} =====\n${await readFile(resolve(directory, file), 'utf8')}`,
      );
    console.log(`Verified browser runtime: ${name} ${version}; ${legal.length} notice files`);
  }
  const sdk = resolve(cache, 'transformers/package/dist/transformers.web.js');
  const ort = resolve(cache, 'onnxruntime-web/package/dist');
  await build({
    entryPoints: [sdk],
    outfile: resolve(destination, 'transformers.mjs'),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    minify: true,
    legalComments: 'eof',
    alias: {
      'onnxruntime-web/webgpu': resolve(ort, 'ort.wasm.min.mjs'),
      'onnxruntime-common': resolve(cache, 'onnxruntime-common/package/dist/esm/index.js'),
    },
  });
  await mkdir(resolve(destination, 'runtime'), { recursive: true });
  for (const file of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
    await copyFile(resolve(ort, file), resolve(destination, 'runtime', file));
  for (const [file, expected] of [
    ['LICENSE', '2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c'],
    ['ThirdPartyNotices.txt', '143764b952fdb1a7c69ce653bfba74a7744d6a8a573bfb73e235fba356c83de3'],
  ]) {
    const local = resolve(cache, file);
    let bytes;
    try {
      bytes = await readFile(local);
    } catch {
      const response = await fetch(
        `https://raw.githubusercontent.com/microsoft/onnxruntime/6af1a932e2286d5c58166085d24c68783033edee/${file}`,
        { signal: AbortSignal.timeout(60000) },
      );
      if (!response.ok) throw new Error(`Missing runtime notice: ${file}`);
      bytes = Buffer.from(await response.arrayBuffer());
    }
    if (createHash('sha256').update(bytes).digest('hex') !== expected)
      throw new Error(`Runtime notice integrity mismatch: ${file}`);
    await writeFile(local, bytes);
    notices.push(`\n===== ONNX Runtime 1.31.1: ${file} =====\n${bytes.toString('utf8')}`);
  }
  await writeFile(resolve(destination, 'THIRD_PARTY.txt'), notices.join('\n'));
}
