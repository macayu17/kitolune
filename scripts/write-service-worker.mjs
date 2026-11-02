import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'apps/web/out');
const appVersion = `${JSON.parse(await readFile(path.join(root, 'package.json'))).version}-m0`;
const engineAssets = JSON.parse(await readFile(path.join(out, 'engine-assets.json')));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
};
async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(file)));
    else files.push(file);
  }
  return files;
}
const all = [];
const scriptHashes = new Set();
for (const file of await walk(out)) {
  const relative = path.relative(out, file).split(path.sep).join('/');
  if (['sw.js', '_headers', 'offline-manifest.json', 'engine-assets.json'].includes(relative))
    continue;
  const bytes = await readFile(file);
  if (relative.endsWith('.html')) {
    for (const match of bytes.toString().matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
      if (match[1])
        scriptHashes.add(`'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`);
    }
  }
  const url =
    relative === 'index.html'
      ? '/'
      : relative.endsWith('/index.html')
        ? `/${relative.slice(0, -10)}`
        : `/${relative}`;
  all.push({
    url,
    bytes: bytes.length,
    sha256: hash(bytes),
    mime: mime[path.extname(file)] ?? 'application/octet-stream',
  });
}
const getAsset = (url) => {
  const asset = all.find((item) => item.url === url);
  if (!asset) throw new Error(`Missing engine asset ${url}`);
  return asset;
};
const pack = (id, urls, capabilities) => {
  const assets = urls.map(getAsset);
  return {
    id,
    version: hash(JSON.stringify(assets)).slice(0, 16),
    assets,
    expectedBytes: assets.reduce((sum, a) => sum + a.bytes, 0),
    capabilities,
    compatibleAppVersions: [appVersion],
  };
};
const packs = [
  pack('merge-pdf', [engineAssets.mergeWorker], [
    'merge',
    'split',
    'rotate',
    'extract',
    'delete',
    'reorder',
    'reverse',
    'duplicate',
    'watermark',
    'number',
    'images',
  ]),
  pack('pdf-studio', [engineAssets.wasm, engineAssets.studioWorker], ['render', 'search']),
];
const coreAssets = all
  .filter((item) => !item.url.startsWith('/workers/') && !item.url.startsWith('/pdfium/'))
  .sort((a, b) => a.url.localeCompare(b.url));
for (const url of [
  '/',
  '/pdf/merge/',
  '/pdf/split/',
  '/pdf/rotate/',
  '/pdf/extract/',
  '/pdf/delete-pages/',
  '/pdf/reorder/',
  '/pdf/reverse-pdf-pages/',
  '/pdf/duplicate-pdf-pages/',
  '/pdf/images-to-pdf/',
  '/pdf/watermark/',
  '/pdf/page-numbers/',
  '/pdf/studio/',
  '/offline/',
  '/privacy/',
  '/404.html',
]) {
  if (!coreAssets.some((item) => item.url === url)) throw new Error(`Missing core route ${url}`);
}
const coreVersion = hash(JSON.stringify({ coreAssets, packs })).slice(0, 16);
const manifest = { appVersion, coreVersion, coreAssets, packs };
await writeFile(path.join(out, 'offline-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
const headers = await readFile(path.join(root, 'apps/web/public/_headers'), 'utf8');
await writeFile(
  path.join(out, '_headers'),
  headers.replace('__SCRIPT_HASHES__', [...scriptHashes].join(' ')),
);
const template = await readFile(
  path.join(root, 'packages/offline-manager/src/service-worker.js'),
  'utf8',
);
await writeFile(
  path.join(out, 'sw.js'),
  `const MANIFEST = ${JSON.stringify(manifest)};\n${template}`,
);
console.log(
  `Offline shell ${coreVersion}: ${coreAssets.length} assets, ${coreAssets.reduce((sum, a) => sum + a.bytes, 0)} bytes`,
);
for (const item of packs)
  console.log(`${item.id} pack ${item.version}: ${item.expectedBytes} bytes`);
