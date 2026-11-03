import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const inventoryPath = new URL('../data/jellykit-tools.json', import.meta.url);
const ledgerPath = new URL('../data/tool_verification.json', import.meta.url);
const source = await readFile(inventoryPath, 'utf8');
const reference = JSON.parse(source);
const aliases = JSON.parse(
  await readFile(new URL('../data/tool_reference_aliases.json', import.meta.url), 'utf8'),
);
const result = await build({
  entryPoints: [fileURLToPath(new URL('../packages/tool-registry/src/index.ts', import.meta.url))],
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
  logLevel: 'silent',
});
const { tools } = await import(
  `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString('base64')}`
);
let previous;
try {
  previous = JSON.parse(await readFile(ledgerPath, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const history = new Map((previous?.tools ?? []).map((row) => [row.reference, row]));
const byId = new Map(tools.map((tool) => [tool.id, tool]));
const rows = reference.map((item) => {
  const key = `${item.category}/${item.slug}`;
  const canonicalId = aliases[item.slug] ?? item.slug;
  const tool = byId.get(canonicalId);
  assert(tool, `Missing registry capability: ${key}`);
  const old = history.get(key);
  return {
    reference: key,
    title: item.title,
    canonicalId,
    implementation: tool.status,
    verification: old?.verification ?? 'not-run',
    evidence: old?.evidence ?? [],
    issues: old?.issues ?? [],
  };
});
assert.equal(
  new Set(rows.map((row) => row.reference)).size,
  reference.length,
  'Duplicate reference keys',
);
const next = {
  source: 'https://jellykit.site/',
  inventory: 'data/jellykit-tools.json',
  inventorySha256: createHash('sha256').update(source).digest('hex'),
  referenceCount: reference.length,
  tools: rows,
};
const contents = `${JSON.stringify(next, null, 2)}\n`;
if (process.argv.includes('--check'))
  assert.deepEqual(previous, next, 'Verification ledger is stale; run pnpm update:tools');
else await writeFile(ledgerPath, contents);
console.log(
  JSON.stringify({
    referenceTools: rows.length,
    implementations: Object.fromEntries(
      [...new Set(rows.map((row) => row.implementation))].map((status) => [
        status,
        rows.filter((row) => row.implementation === status).length,
      ]),
    ),
    notTested: rows.filter((row) => row.verification === 'not-run').length,
  }),
);
