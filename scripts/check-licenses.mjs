// Fails on AGPL/GPL anywhere in the dependency tree; lists weak-copyleft items for review.
import { execSync } from 'node:child_process';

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

for (const [license, packages] of Object.entries(byLicense)) {
  for (const item of packages) {
    total += 1;
    const id = `${item.name}@${item.versions.join('/')} (${license})`;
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
