import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const root = process.cwd();
const output = path.resolve(
  process.argv[2] ??
    path.join('benchmarks/results', new Date().toISOString().replace(/[:.]/g, '-'), 'qpdf-rebuild'),
);
const require = createRequire(import.meta.url);
const packageRoot = path.dirname(require.resolve('@mssio/qpdf-wasm/package.json'));
const packageInfo = JSON.parse(await readFile(path.join(packageRoot, 'package.json')));
assert.equal(packageInfo.version, '1.1.0');
const sourceCommit = '5c774fe36c5398e7472e63a6c7d3f965cd5d84a9';
const sourceTagObject = 'f27b3f38dce148899e53efad03589060f8b15e1d';
const qpdfCommit = '4eba95899886e851cc41d76886483b347612f2a8';
const image =
  'emscripten/emsdk:6.0.11@sha256:cdefec943f04fd4b2b2fe23b0a1a346be9fc560ef5784a83faa27dd351381372';
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const git = (directory, ...args) =>
  execFileSync('git', ['-C', directory, ...args], { encoding: 'utf8' }).trim();
const published = {};
await mkdir(output, { recursive: true });
for (const file of ['qpdf.wasm', 'qpdf.mjs', 'THIRD_PARTY_NOTICES.md']) {
  const bytes = await readFile(
    path.join(packageRoot, file.endsWith('.md') ? file : `dist/wasm/${file}`),
  );
  published[file] = { bytes: bytes.length, sha256: digest(bytes) };
}
assert.equal(
  published['qpdf.wasm'].sha256,
  'b7530183edceab1471f3a36847f2b8a11736434d5ce4e107a93806f16f84b4ab',
);
const rebuilds = [];
for (const [directory, log] of [
  ['.bench/qpdf-rebuild', '.bench/qpdf-rebuild-1.log'],
  ['.bench/qpdf-rebuild-repeat', '.bench/qpdf-rebuild-2.log'],
]) {
  assert.equal(git(directory, 'rev-parse', 'HEAD'), sourceCommit);
  assert.equal(git(directory, 'rev-parse', `${sourceTagObject}^{commit}`), sourceCommit);
  assert.equal(git(path.join(directory, 'vendor/qpdf'), 'rev-parse', 'HEAD'), qpdfCommit);
  assert.equal(
    git(directory, 'status', '--porcelain', '--untracked-files=no'),
    '',
    'Tracked source changed.',
  );
  assert.equal(
    git(path.join(directory, 'vendor/qpdf'), 'status', '--porcelain', '--untracked-files=no'),
    '',
  );
  assert.equal(
    (await readFile(path.join(directory, 'build/emsdk-version'), 'utf8')).trim(),
    '6.0.11',
  );
  assert.equal(
    (await readFile(path.join(directory, 'build/emsdk-digest'), 'utf8')).trim(),
    image.split('@')[1],
  );
  const logBytes = await readFile(log);
  assert(
    logBytes.toString('utf8').includes('Built qpdf 12.4.2 with Emscripten 6.0.11'),
    'Build success marker is missing.',
  );
  const retainedLog = path.join(output, `build-${rebuilds.length + 1}.log`);
  await writeFile(retainedLog, logBytes);
  const files = {};
  for (const file of Object.keys(published)) {
    const bytes = await readFile(
      path.join(directory, file.endsWith('.md') ? file : `src/wasm/${file}`),
    );
    files[file] = { bytes: bytes.length, sha256: digest(bytes) };
    assert.deepEqual(
      files[file],
      published[file],
      `Rebuilt ${file} differs from the pinned distribution.`,
    );
  }
  rebuilds.push({
    directory,
    log: path.relative(root, retainedLog),
    logSha256: digest(logBytes),
    files,
  });
}
const report = {
  schemaVersion: 1,
  date: new Date().toISOString(),
  sourceTagObject,
  sourceCommit,
  qpdfCommit,
  image,
  package: packageInfo.version,
  rebuilds,
  published,
  passed: true,
};
await writeFile(path.join(output, 'source-rebuild.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Two clean builds match the pinned WASM, glue and notices byte for byte.');
console.log(path.relative(root, path.join(output, 'source-rebuild.json')));
