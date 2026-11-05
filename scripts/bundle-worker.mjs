// Bundles the private merge worker into a single same-origin module file.
import { build } from 'esbuild';
import { readFile, rename, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const web = path.join(root, 'apps/web');
const outfile = path.join(web, 'public/workers/merge.worker.js');

const result = await build({
  metafile: true,
  absWorkingDir: web,
  entryPoints: [path.join(web, 'src/workers/merge.worker.ts')],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  sourcemap: false,
  legalComments: 'eof',
  logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
});

const { size } = await stat(outfile);
const byPackage = new Map();
for (const [input, info] of Object.entries(Object.values(result.metafile.outputs)[0].inputs)) {
  const match = input.match(/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?((?:@[^/]+\/)?[^/]+)/);
  const key = match ? match[1] : 'workspace';
  byPackage.set(key, (byPackage.get(key) ?? 0) + info.bytesInOutput);
}
const largest = [...byPackage].sort((a, b) => b[1] - a[1]).slice(0, 5);
console.log(`merge.worker.js bundled: ${size} bytes`);
console.log(largest.map(([name, bytes]) => `  ${name}: ${bytes}`).join('\n'));

for (const name of ['studio', 'string', 'image', 'archive', 'embedding']) {
  await build({
    absWorkingDir: web,
    entryPoints: [path.join(web, `src/workers/${name}.worker.ts`)],
    outfile: path.join(web, `public/workers/${name}.worker.js`),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    legalComments: 'eof',
    logLevel: 'warning',
  });
  console.log(
    `${name}.worker.js bundled: ${(await stat(path.join(web, `public/workers/${name}.worker.js`))).size} bytes`,
  );
}
const assets = JSON.parse(await readFile(path.join(web, 'public/engine-assets.json'), 'utf8'));
for (const name of ['merge', 'studio', 'string', 'image', 'archive', 'embedding']) {
  const file = path.join(web, `public/workers/${name}.worker.js`);
  const hash = createHash('sha256')
    .update(await readFile(file))
    .digest('hex')
    .slice(0, 16);
  assets[`${name}Worker`] = `/workers/${name}.${hash}.worker.js`;
  await rename(file, path.join(web, 'public', assets[`${name}Worker`]));
}
await writeFile(path.join(web, 'public/engine-assets.json'), JSON.stringify(assets));
