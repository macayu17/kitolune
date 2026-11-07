import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = path.join(root, 'apps/web/out');
const manifest = JSON.parse(await readFile(path.join(source, 'offline-manifest.json'), 'utf8'));
if (!/^[a-f0-9]{16}$/.test(manifest.coreVersion)) throw new Error('Build the static export first.');
const target = path.join(root, '.bench', `vercel-${manifest.coreVersion}`);
const headers = [];
for (const line of (await readFile(path.join(source, '_headers'), 'utf8')).split(/\r?\n/)) {
  if (!line.trim() || line.trim().startsWith('!')) continue;
  if (!/^\s/.test(line)) headers.push({ source: line.trim().replace(/\*/g, '(.*)'), headers: [] });
  else {
    const colon = line.indexOf(':');
    if (colon < 0 || !headers.length) throw new Error('Invalid static header configuration.');
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (value.includes('__SCRIPT_HASHES__')) throw new Error('Build security headers first.');
    headers.at(-1).headers.push({ key, value });
  }
}
if (
  !headers[0]?.headers.some(
    ({ key, value }) => key === 'Content-Security-Policy' && value.includes("form-action 'none'"),
  )
)
  throw new Error('The export has no document privacy policy.');
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true });
await writeFile(
  path.join(target, 'vercel.json'),
  `${JSON.stringify({ framework: null, buildCommand: '', installCommand: '', outputDirectory: '.', trailingSlash: true, headers }, null, 2)}\n`,
);
console.log(target);
