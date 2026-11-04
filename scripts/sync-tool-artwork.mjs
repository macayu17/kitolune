import { readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folder = path.join(root, 'apps/web/public/illustrations/tools');
const files = await readdir(folder).catch((error) => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
const entries = files
  .filter((file) => /^[a-z0-9-]+\.webp$/.test(file))
  .sort()
  .map((file) => {
    const id = file.slice(0, -5);
    return [id, `tools/${id}`];
  });
await writeFile(
  path.join(root, 'apps/web/src/lib/tool-artwork-manifest.json'),
  `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`,
);
console.log(`${entries.length} tool-specific illustrations linked.`);
