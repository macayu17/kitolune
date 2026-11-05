import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@kitolune/tool-registry/unit-converters': path.join(
        root,
        'packages/tool-registry/src/unit-converters.ts',
      ),
      '@kitolune/processing-core': path.join(root, 'packages/processing-core/src/index.ts'),
      '@kitolune/pdf-engine': path.join(root, 'packages/pdf-engine/src/index.ts'),
      '@kitolune/tool-registry': path.join(root, 'packages/tool-registry/src/index.ts'),
      '@kitolune/local-storage': path.join(root, 'packages/local-storage/src/index.ts'),
      '@kitolune/offline-manager': path.join(root, 'packages/offline-manager/src/index.ts'),
      '@kitolune/testing-fixtures': path.join(root, 'packages/testing-fixtures/src/index.ts'),
      '@kitolune/ui': path.join(root, 'packages/ui/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['packages/**/*.test.ts', 'apps/web/src/**/*.test.ts', 'tests/**/*.test.ts'],
    fileParallelism: true,
  },
});
