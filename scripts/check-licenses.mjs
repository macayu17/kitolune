// Fails on AGPL/GPL anywhere in the dependency tree; lists weak-copyleft items for review.
import { execSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const resultsDirectory =
  process.argv[2] ??
  path.join('benchmarks/results', new Date().toISOString().replace(/[:.]/g, '-'));
const retainedNotices = JSON.parse(await readFile('data/dependency_notices.json', 'utf8'));

// Some pinned packages distribute their full license in README rather than LICENSE.
function hasFullLicense(text) {
  const apache =
    text.includes('Version 2.0, January 2004') &&
    text.includes('http://www.apache.org/licenses/') &&
    text.includes('END OF TERMS AND CONDITIONS') &&
    [
      'Definitions',
      'Grant of Copyright License',
      'Grant of Patent License',
      'Redistribution',
      'Submission of Contributions',
      'Trademarks',
      'Disclaimer of Warranty',
      'Limitation of Liability',
      'Accepting Warranty or Additional Liability',
    ].every((heading, index) => text.includes(`${index + 1}. ${heading}`));
  return (
    /copyright/i.test(text) &&
    ((/permission is hereby granted/i.test(text) && /the software is provided/i.test(text)) ||
      (/redistribution and use/i.test(text) && /this software is provided/i.test(text)) ||
      apache)
  );
}
assert(!hasFullLicense('Copyright example. License: MIT.'));
assert(hasFullLicense(await readFile('apps/web/node_modules/next/license.md', 'utf8')));
const apacheLicense = await readFile(
  'apps/web/src/licenses/workerd-1.20261023.1-Apache-2.0.txt',
  'utf8',
);
assert(hasFullLicense(apacheLicense));
assert(!hasFullLicense(apacheLicense.slice(0, apacheLicense.indexOf('4. Redistribution.'))));

function validateRetainedNotice(entry, declaredLicense, text) {
  assert.equal(
    entry.license,
    declaredLicense,
    'Retained notice license differs from package metadata.',
  );
  assert(/^[a-zA-Z0-9._-]+\.txt$/.test(entry.file), 'Invalid retained notice filename.');
  assert.equal(
    createHash('sha256').update(text).digest('hex'),
    entry.sha256,
    'Retained notice integrity mismatch.',
  );
  assert(hasFullLicense(text), 'Retained notice must contain the complete grant and disclaimer.');
}

const sampleLicense = await readFile('apps/web/node_modules/next/license.md', 'utf8');
const sampleEntry = {
  license: 'MIT',
  file: 'sample.txt',
  sha256: createHash('sha256').update(sampleLicense).digest('hex'),
};
assert.doesNotThrow(() => validateRetainedNotice(sampleEntry, 'MIT', sampleLicense));
assert.throws(
  () => validateRetainedNotice(sampleEntry, 'MIT', sampleLicense + 'changed'),
  /integrity/,
);
assert.throws(() => validateRetainedNotice(sampleEntry, 'Apache-2.0', sampleLicense), /metadata/);
assert.throws(
  () => validateRetainedNotice({ ...sampleEntry, file: '../sample.txt' }, 'MIT', sampleLicense),
  /filename/,
);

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
const unresolvedNotices = [];
const retainedUpstreamNotices = [];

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
    if (!found) {
      missingNoticeFiles.push(id);
      let complete = item.versions.length > 0;
      for (const version of item.versions) {
        const packageVersion = `${item.name}@${version}`;
        const entry = retainedNotices[packageVersion];
        if (!entry) {
          complete = false;
          continue;
        }
        assert(/^[a-zA-Z0-9._-]+\.txt$/.test(entry.file), 'Invalid retained notice filename.');
        const text = await readFile(path.join('apps/web/src/licenses', entry.file), 'utf8');
        validateRetainedNotice(entry, license, text);
        notices.push(
          `${packageVersion} (${license}) — retained upstream notice\n${entry.source}\n\n${text}`,
        );
        retainedUpstreamNotices.push({ package: packageVersion, ...entry });
      }
      found = complete;
    }
    if (!found) unresolvedNotices.push(id);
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
await mkdir(resultsDirectory, { recursive: true });
console.log(`License/SBOM reports: ${resultsDirectory}`);
await writeFile(
  path.join(resultsDirectory, 'sbom.json'),
  `${JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.6', version: 1, components }, null, 2)}\n`,
);
await mkdir('apps/web/public/licenses', { recursive: true });
await writeFile(
  'apps/web/public/licenses/THIRD_PARTY.txt',
  'Resolved dependency license texts (including build/test dependencies).\n\n' +
    notices.join('\n\n----------------\n\n'),
);
console.log(`Packages missing package-local license text: ${missingNoticeFiles.length}`);
console.log(`Verified retained upstream notices: ${retainedUpstreamNotices.length}`);
console.log(`Unresolved notices: ${unresolvedNotices.length}`);
for (const id of unresolvedNotices) console.log(`  ${id}`);
await writeFile(
  path.join(resultsDirectory, 'license-review.json'),
  JSON.stringify(
    {
      packagesScanned: total,
      strongCopyleft: blocked,
      review: flagged,
      missingRootLicenseFiles: missingNoticeFiles,
      retainedUpstreamNotices,
      unresolvedNotices,
    },
    null,
    2,
  ) + '\n',
);
