import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { prepareAiRuntime } from '../../scripts/prepare-ai-runtime.mjs';
const manifest = JSON.parse(await readFile(new URL('./assets.json', import.meta.url)));
const root = resolve(import.meta.dirname, '../../.bench/category-nli/public');
await prepareAiRuntime(root);
for (const asset of manifest.assets) {
  assert(
    /^(config.json|tokenizer.json|tokenizer_config.json|special_tokens_map.json|onnx\/model_quantized.onnx)$/.test(
      asset.file,
    ),
  );
  const file = resolve(root, 'models', manifest.model, asset.file);
  let bytes;
  try {
    bytes = await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const response = await fetch(
      `https://huggingface.co/${manifest.model}/resolve/${manifest.revision}/${asset.file}`,
      { signal: AbortSignal.timeout(180000) },
    );
    assert(response.ok, `Model download failed: ${asset.file}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  assert.equal(bytes.length, asset.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256);
  await mkdir(resolve(file, '..'), { recursive: true });
  await writeFile(file, bytes);
}
await copyFile(new URL('./worker.mjs', import.meta.url), resolve(root, 'worker.mjs'));
console.log(
  `Prepared pinned local classification model: ${manifest.assets.reduce((sum, a) => sum + a.bytes, 0)} bytes`,
);
