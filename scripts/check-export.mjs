// Static export audit: routes, metadata, file sizes, shipped engines, external references.
import { readdir, readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRegistry } from './load-registry.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'apps/web/out');
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const ROUTES = [
  'index.html',
  'images/screenshot-studio/index.html',
  'pdf/merge/index.html',
  'pdf/split/index.html',
  'pdf/rotate/index.html',
  'pdf/extract/index.html',
  'pdf/delete-pages/index.html',
  'pdf/reorder/index.html',
  'pdf/reverse-pdf-pages/index.html',
  'pdf/duplicate-pdf-pages/index.html',
  'pdf/images-to-pdf/index.html',
  'pdf/watermark/index.html',
  'pdf/page-numbers/index.html',
  'pdf/pdf-to-images/index.html',
  'pdf/extract-text/index.html',
  'pdf/crop-pdf/index.html',
  'pdf/resize-pdf/index.html',
  'pdf/flip-pdf/index.html',
  'pdf/split-pdf-in-half/index.html',
  'pdf/n-up-pdf/index.html',
  'pdf/pdf-headers-footers/index.html',
  'pdf/pdf-bates-numbering/index.html',
  'pdf/text-to-pdf/index.html',
  'pdf/studio/index.html',
  'privacy/index.html',
  'offline/index.html',
  'workflows/index.html',
  'ai/document-search/index.html',
  'ai/text-similarity/index.html',
];
const UNPUBLISHED = ['pdf/encrypt-pdf/index.html', 'pdf/viewer/index.html'];
const failures = [];
const { publishedToolPages, publishedInformationPages } = await loadRegistry();
const indexablePaths = new Set(
  [...publishedToolPages, ...publishedInformationPages].map((page) => page.pathname),
);
const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');

// Both hosts must enforce the same document privacy and worker network policies.
const vercel = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
const exportedHeaders = [];
for (const line of (await readFile(path.join(out, '_headers'), 'utf8')).split(/\r?\n/)) {
  if (!line.trim() || line.trim().startsWith('!')) continue;
  if (!/^\s/.test(line))
    exportedHeaders.push({ source: line.trim().replace(/\*/g, '(.*)'), headers: [] });
  else {
    const colon = line.indexOf(':');
    if (colon < 0 || !exportedHeaders.length) throw new Error('Invalid exported headers.');
    exportedHeaders.at(-1).headers.push({
      key: line.slice(0, colon).trim(),
      value: line.slice(colon + 1).trim(),
    });
  }
}
if (JSON.stringify(vercel.headers) !== JSON.stringify(exportedHeaders))
  failures.push('Vercel response headers differ from the verified static export.');

async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const files = await walk(out);
const rel = (full) => path.relative(out, full).split(path.sep).join('/');

const artwork = new Set(files.map(rel).filter((file) => file.startsWith('illustrations/')));
for (const file of artwork)
  if (
    !file.startsWith('illustrations/240/') &&
    !artwork.has(file.replace('illustrations/', 'illustrations/240/'))
  )
    failures.push(`${file} has no 240px variant; run scripts/make-illustration-thumbs.py`);

let totalBytes = 0;
let largest = { file: '', bytes: 0 };
for (const file of files) {
  const { size } = await stat(file);
  totalBytes += size;
  if (size > largest.bytes) largest = { file: rel(file), bytes: size };
  if (size > MAX_FILE_BYTES)
    failures.push(`${rel(file)} is ${size} bytes, above the 25 MiB asset limit`);
}

const titles = new Map();
const routeSizes = [];
for (const route of [...ROUTES, '404.html']) {
  const html = await readFile(path.join(out, route), 'utf8').catch(() => null);
  if (html === null) {
    failures.push(`missing ${route}`);
    continue;
  }
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1];
  if (!title) failures.push(`${route} has no title`);
  if (!description) failures.push(`${route} has no description`);
  const pathname = route === 'index.html' ? '/' : `/${route.replace(/index\.html$/, '')}`;
  const noindex = /<meta name="robots" content="noindex(?:, [^"]*)?"/.test(html);
  if (noindex === indexablePaths.has(pathname))
    failures.push(`${route} indexability differs from the approved publishing policy`);
  if (!/<h1[^>]*>/.test(html)) failures.push(`${route} has no h1 in static HTML`);
  if (/rel="canonical"/.test(html) && !configuredOrigin)
    failures.push(`${route} declares a canonical URL without NEXT_PUBLIC_SITE_URL`);
  if (title) {
    if (titles.has(title)) failures.push(`${route} reuses the title of ${titles.get(title)}`);
    titles.set(title, route);
  }
  const scripts = [
    ...new Set([...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((match) => match[1])),
  ];
  let initialJsBytes = 0;
  let initialJsGzipBytes = 0;
  for (const src of scripts) {
    const bytes = await readFile(path.join(out, src));
    initialJsBytes += bytes.length;
    initialJsGzipBytes += gzipSync(bytes).length;
  }
  routeSizes.push({ route, initialJsBytes, initialJsGzipBytes });
  for (const match of html.matchAll(
    /<(?:script|link|img|iframe)[^>]+(?:src|href)="(https?:)?\/\/[^"]+"/g,
  )) {
    // A canonical is a signal, not a load; it may only name the approved origin.
    if (
      configuredOrigin &&
      match[0].startsWith('<link rel="canonical"') &&
      match[0].includes(`href="${configuredOrigin}/`)
    )
      continue;
    failures.push(`${route} loads an external resource: ${match[0].slice(0, 120)}`);
  }
}
for (const route of UNPUBLISHED) {
  if (files.some((file) => rel(file) === route))
    failures.push(`${route} must not be published in M0`);
}

const PDFJS_MARKERS = ['GlobalWorkerOptions', 'pdfjs-dist', 'pdf.worker'];
const externalStrings = new Map();
for (const file of files.filter((item) => /\.(js|css|html)$/.test(item))) {
  const text = await readFile(file, 'utf8');
  for (const marker of PDFJS_MARKERS) {
    if (text.includes(marker)) failures.push(`${rel(file)} contains PDF.js marker "${marker}"`);
  }
  if (file.endsWith('.css') && /url\(\s*['"]?https?:/.test(text))
    failures.push(`${rel(file)} references a remote CSS asset`);
  for (const match of text.matchAll(/https?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)) {
    const host = match[1].toLowerCase();
    externalStrings.set(host, (externalStrings.get(host) ?? 0) + 1);
  }
}

console.log(`Exported files: ${files.length}, total ${totalBytes} bytes`);
console.log(`Largest file: ${largest.file} (${largest.bytes} bytes; limit ${MAX_FILE_BYTES})`);
console.log(`Unique titles: ${titles.size}`);
console.log(
  'External host strings in shipped text (not requests; runtime privacy tests check requests):',
);
for (const [host, count] of [...externalStrings].sort((a, b) => b[1] - a[1]))
  console.log(`  ${host}: ${count}`);

if (failures.length > 0) {
  console.error(`Export check failed (${failures.length}):`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
await mkdir(path.join(root, 'benchmarks/results/2026-11-01'), { recursive: true });
await writeFile(
  path.join(root, 'benchmarks/results/2026-11-01/export.json'),
  JSON.stringify(
    {
      date: new Date().toISOString(),
      files: files.length,
      totalBytes,
      largest,
      routeSizes,
      pass: true,
    },
    null,
    2,
  ) + '\n',
);
console.log('Export check passed.');
