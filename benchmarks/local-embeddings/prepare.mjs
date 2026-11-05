import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { prepareAiRuntime } from '../../scripts/prepare-ai-runtime.mjs';
const root = resolve(import.meta.dirname, '../../.bench/ai-feasibility/public');
await prepareAiRuntime(root);
const revision = '751bff37182d3f1213fa05d7196b954e230abad9';
const files = [
  ['config.json', '72147e4ff4426ebedbfa2146c4a0999def51a313', 650],
  ['tokenizer.json', 'c17ed520ed8438736732a54957a69306b8822215', 711661],
  ['tokenizer_config.json', '37fca74771bc76a8e01178ce3a6055a0995f8093', 366],
  ['special_tokens_map.json', 'a8b3208c2884c4efb86e49300fdd3dc877220cdf', 125],
  [
    'onnx/model_quantized.onnx',
    'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1',
    22972370,
  ],
];
const assets = [];
for (const [file, expected, size] of files) {
  const destination = resolve(root, 'models/Xenova/all-MiniLM-L6-v2', file);
  let bytes;
  try {
    bytes = await readFile(destination);
  } catch {
    const response = await fetch(
      `https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/${revision}/${file}`,
      { signal: AbortSignal.timeout(180000) },
    );
    if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  const digest =
    expected.length === 64
      ? createHash('sha256').update(bytes).digest('hex')
      : createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
  if (bytes.length !== size || digest !== expected)
    throw new Error(`Model integrity mismatch: ${file}`);
  await mkdir(resolve(destination, '..'), { recursive: true });
  await writeFile(destination, bytes);
  assets.push({
    file,
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
}
await copyFile(resolve(import.meta.dirname, 'worker.mjs'), resolve(root, 'embedding-worker.mjs'));
await writeFile(
  resolve(import.meta.dirname, 'assets.json'),
  JSON.stringify({ model: 'Xenova/all-MiniLM-L6-v2', revision, assets }, null, 2) + '\n',
);
console.log(
  `Verified embedding model: ${assets.reduce((sum, asset) => sum + asset.bytes, 0)} bytes`,
);
