import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { expect, it } from 'vitest';
import { tools, toolsWithRoutes } from '../packages/tool-registry/src/index';
import { toolArtwork } from '../apps/web/src/lib/tool-artwork';

it('every registry tool has a bundled raster image, including coming-soon tools', async () => {
  const sources = new Set(tools.map((tool) => toolArtwork(tool.id, tool.category)));
  await Promise.all(
    [...sources].map(async (source) => {
      const bytes = await readFile(path.join(process.cwd(), 'apps/web/public', source));
      expect(bytes.subarray(0, 4).toString()).toBe('RIFF');
      expect(bytes.subarray(8, 12).toString()).toBe('WEBP');
      expect(bytes.length).toBeLessThan(150_000);
    }),
  );
  expect(toolArtwork('new-tool', 'unrecognized')).toBe('/illustrations/category-files.webp');
  expect(toolArtwork('split-future-pdf', 'pdf')).toBe('/illustrations/split.webp');
});

it('uses different artwork for extracting text, extracting pages, and deleting pages', async () => {
  const sources = ['extract-pdf-text', 'extract-pdf-pages', 'delete-pdf-pages'].map((id) =>
    toolArtwork(id, 'pdf'),
  );
  expect(new Set(sources).size).toBe(sources.length);
  const hashes = await Promise.all(
    sources.map(async (source) =>
      createHash('sha256')
        .update(await readFile(path.join(process.cwd(), 'apps/web/public', source)))
        .digest('hex'),
    ),
  );
  expect(new Set(hashes).size).toBe(hashes.length);
});

it('every available tool has its own image rather than a shared category fallback', async () => {
  const available = toolsWithRoutes();
  const sources = available.map((tool) => toolArtwork(tool.id, tool.category));
  expect(new Set(sources).size).toBe(available.length);
  expect(sources.every((source) => !source.includes('/category-'))).toBe(true);
  const hashes = await Promise.all(
    sources.map(async (source) =>
      createHash('sha256')
        .update(await readFile(path.join(process.cwd(), 'apps/web/public', source)))
        .digest('hex'),
    ),
  );
  expect(new Set(hashes).size).toBe(available.length);
});
