import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
export async function loadRegistry() {
  const result = await build({
    entryPoints: [
      fileURLToPath(new URL('../packages/tool-registry/src/index.ts', import.meta.url)),
    ],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });
  return import(
    `data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString('base64')}`
  );
}
