import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { prepareAiRuntime } from './prepare-ai-runtime.mjs';

const root = resolve(import.meta.dirname, '..');
const destination = resolve(root, 'apps/web/public/ai');
const cache = resolve(root, '.bench/ai-model');
const manifest = JSON.parse(await readFile(resolve(root, 'data/local-ai-model.json'), 'utf8'));
await prepareAiRuntime(destination);
for (const asset of manifest.assets) {
  const file = resolve(destination, 'models', manifest.model, asset.file);
  const cached = resolve(cache, asset.file);
  let bytes;
  try {
    bytes = await readFile(cached);
  } catch {
    const response = await fetch(
      `https://huggingface.co/${manifest.model}/resolve/${manifest.revision}/${asset.file}`,
      { signal: AbortSignal.timeout(180000) },
    );
    if (!response.ok) throw new Error(`Model asset unavailable: ${asset.file}`);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (
    bytes.length !== asset.bytes ||
    createHash('sha256').update(bytes).digest('hex') !== asset.sha256
  )
    throw new Error(`Model integrity mismatch: ${asset.file}`);
  await mkdir(resolve(file, '..'), { recursive: true });
  await mkdir(resolve(cached, '..'), { recursive: true });
  await writeFile(cached, bytes);
  await writeFile(file, bytes);
}
const notices = resolve(destination, 'THIRD_PARTY.txt');
const license = await readFile(notices, 'utf8');
await writeFile(
  notices,
  `${license}\n===== Sentence embedding model =====\nXenova/all-MiniLM-L6-v2, revision ${manifest.revision}\nBased on sentence-transformers/all-MiniLM-L6-v2; model cards declare Apache-2.0.\nhttps://huggingface.co/Xenova/all-MiniLM-L6-v2/tree/${manifest.revision}\nThe Apache-2.0 license text is included above with Transformers.js.\n`,
);
console.log('Prepared opt-in local AI assets.');
