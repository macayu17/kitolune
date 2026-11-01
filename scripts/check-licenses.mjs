// Fails on AGPL/GPL anywhere in the dependency tree; lists weak-copyleft items for review.
import { execSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';

// Some pinned packages distribute their full license in README rather than LICENSE.
function hasFullLicense(text) {
  return (
    /copyright/i.test(text) &&
    ((/permission is hereby granted/i.test(text) && /the software is provided/i.test(text)) ||
      (/redistribution and use/i.test(text) && /this software is provided/i.test(text)))
  );
}
assert(!hasFullLicense('Copyright example. License: MIT.'));
assert(hasFullLicense(await readFile('apps/web/node_modules/next/license.md', 'utf8')));

const raw = execSync('pnpm licenses list --json', {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
  stdio: ['ignore', 'pipe', 'ignore'],
});
const byLicense = JSON.parse(raw.replace(/^\uFEFF/, ''));

const strong = /\bA?GPL\b|\bGPL-/;
const review = /\bLGPL|\bMPL|\bEPL|\bCDDL|\bCC-BY/;
const blocked = [];
const flagged = [];
let total = 0;
const components = [];
const notices = [];
const missingNoticeFiles = [];

for (const [license, packages] of Object.entries(byLicense)) {
  for (const item of packages) {
    total += 1;
    for (const version of item.versions)
      components.push({
        type: 'library',
        name: item.name,
        version,
        licenses: [{ license: { name: license } }],
      });
    const id = `${item.name}@${item.versions.join('/')} (${license})`;
    let found = false;
    for (const directory of item.paths ?? []) {
      for (const file of await readdir(directory, { withFileTypes: true })) {
        if (file.isFile() && /^(?:licen[cs]e|copying|notice)(?:[.-].*)?$/i.test(file.name)) {
          notices.push(
            `${id} — ${file.name}\n\n${await readFile(path.join(directory, file.name), 'utf8')}`,
          );
          found = true;
        }
      }
      if (!found) {
        const readme = (await readdir(directory)).find((name) =>
          /^readme(?:\.md|\.txt)?$/i.test(name),
        );
        if (readme) {
          const text = await readFile(path.join(directory, readme), 'utf8');
          if (hasFullLicense(text)) {
            notices.push(`${id} — full license in ${readme}\n\n${text}`);
            found = true;
          }
        }
      }
    }
    if (!found) missingNoticeFiles.push(id);
    if (strong.test(license.replace(/LGPL/g, ''))) blocked.push(id);
    else if (review.test(license)) flagged.push(id);
  }
}

console.log(`Packages scanned: ${total}`);
console.log(`License families: ${Object.keys(byLicense).sort().join(', ')}`);
console.log(`Review (weak copyleft or attribution): ${flagged.length}`);
for (const id of flagged) console.log(`  ${id}`);
if (blocked.length > 0) {
  console.error(`AGPL/GPL packages found: ${blocked.length}`);
  for (const id of blocked) console.error(`  ${id}`);
  process.exit(1);
}
console.log('AGPL/GPL packages found: 0');
await mkdir('benchmarks/results/2026-11-01', { recursive: true });
await writeFile(
  'benchmarks/results/2026-11-01/sbom.json',
  `${JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, components }, null, 2)}\n`,
);
await mkdir('apps/web/public/licenses', { recursive: true });
await writeFile(
  'apps/web/public/licenses/THIRD_PARTY.txt',
  'Resolved dependency license texts (including build/test dependencies).\n\n' +
    notices.join('\n\n----------------\n\n'),
);
console.log(
  `Packages without a license file or complete README license: ${missingNoticeFiles.length}`,
);
for (const id of missingNoticeFiles) console.log(`  ${id}`);
await writeFile(
  'benchmarks/results/2026-11-01/license-review.json',
  JSON.stringify(
    {
      packagesScanned: total,
      strongCopyleft: blocked,
      review: flagged,
      missingRootLicenseFiles: missingNoticeFiles,
    },
    null,
    2,
  ) + '\n',
);
