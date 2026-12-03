import { describe, expect, it } from 'vitest';
import { toolDefinitionSchema } from './schema';
import { releasedTools, tools, toolsWithRoutes } from './tools';
import reference from '../../../data/jellykit-tools.json';
import aliases from '../../../data/tool_reference_aliases.json';

describe('tool registry', () => {
  it('tracks every reference capability without creating duplicate implementations for aliases', () => {
    const mapping: Record<string, string> = aliases;
    expect(reference).toHaveLength(496);
    for (const item of reference) {
      const id = mapping[item.slug] ?? item.slug;
      expect(
        tools.find((tool) => tool.id === id),
        `${item.category}/${item.slug}`,
      ).toBeDefined();
    }
  });
  it('publishes only the milestone routes and keeps every page out of the index', () => {
    const ids = tools.map((tool) => tool.id);
    expect(ids.slice(0, 19)).toEqual([
      'merge-pdf',
      'split-pdf',
      'rotate-pdf',
      'extract-pdf-pages',
      'delete-pdf-pages',
      'reorder-pdf',
      'reverse-pdf-pages',
      'duplicate-pdf-pages',
      'images-to-pdf',
      'watermark-pdf',
      'page-numbers-pdf',
      'crop-pdf',
      'resize-pdf',
      'flip-pdf',
      'split-pdf-in-half',
      'n-up-pdf',
      'pdf-headers-footers',
      'pdf-bates-numbering',
      'text-to-pdf',
    ]);
    expect(ids).toEqual(
      expect.arrayContaining([
        'pdf-metadata',
        'image-resize',
        'word-counter',
        'zip-creator',
        'json-formatter',
        'percentage-calculator',
        'csv-to-json',
        'contrast-checker',
      ]),
    );
    expect(ids).toContain('pdf-to-images');
    expect(ids).toContain('encrypt-pdf');
    expect(tools.every((tool) => tool.indexable === false)).toBe(true);
    expect(releasedTools()).toEqual([]);
    const routes = toolsWithRoutes().map((tool) => tool.route);
    expect(routes.slice(0, 19)).toEqual([
      '/pdf/merge/',
      '/pdf/split/',
      '/pdf/rotate/',
      '/pdf/extract/',
      '/pdf/delete-pages/',
      '/pdf/reorder/',
      '/pdf/reverse-pdf-pages/',
      '/pdf/duplicate-pdf-pages/',
      '/pdf/images-to-pdf/',
      '/pdf/watermark/',
      '/pdf/page-numbers/',
      '/pdf/crop-pdf/',
      '/pdf/resize-pdf/',
      '/pdf/flip-pdf/',
      '/pdf/split-pdf-in-half/',
      '/pdf/n-up-pdf/',
      '/pdf/pdf-headers-footers/',
      '/pdf/pdf-bates-numbering/',
      '/pdf/text-to-pdf/',
    ]);
    expect(routes).toContain('/images/image-resize/');
    expect(routes).toContain('/pdf/pdf-metadata/');
    expect(routes).not.toContain('/pdf/encrypt-pdf/');
    expect(tools.find((tool) => tool.id === 'encrypt-pdf')?.status).toBe('blocked');
  });

  it('refuses to mark an unfinished tool as indexable', () => {
    const merge = tools[0];
    expect(merge).toBeDefined();
    const invalid = toolDefinitionSchema.safeParse({
      ...merge,
      indexable: true,
      status: 'implemented',
    });
    expect(invalid.success).toBe(false);
  });

  it('keeps coming-soon tools out of published routes and uses unique IDs and paths', () => {
    expect(new Set(tools.map((tool) => tool.id)).size).toBe(tools.length);
    expect(new Set(tools.map((tool) => tool.route)).size).toBe(tools.length);
    const unavailable = tools.filter((tool) => ['planned', 'blocked'].includes(tool.status));
    expect(unavailable.map((tool) => tool.id)).toEqual(
      expect.arrayContaining(['edit-pdf-text', 'word-to-pdf', 'encrypt-pdf', 'html-minifier']),
    );
    const routes = new Set(toolsWithRoutes().map((tool) => tool.route));
    expect(new Set(toolsWithRoutes().map((tool) => tool.seo.title)).size).toBe(
      toolsWithRoutes().length,
    );
    for (const tool of unavailable) {
      expect(routes.has(tool.route)).toBe(false);
      expect(tool.indexable).toBe(false);
      expect(tool.offlineAfterInstall).toBe(false);
    }
  });
});

describe('tool guides', () => {
  it('link only to real tools and name a privacy test that exists', async () => {
    const { existsSync } = await import('node:fs');
    const { toolGuides, relatedGuideTools } = await import('./tool-guides');
    for (const [id, guide] of Object.entries(toolGuides)) {
      expect(
        tools.some((tool) => tool.id === id && tool.route),
        id,
      ).toBe(true);
      expect(
        relatedGuideTools(guide).map((tool) => tool.id),
        id,
      ).toEqual(guide.relatedToolIds);
      expect(existsSync(new URL(`../../../${guide.networkEvidence}`, import.meta.url)), id).toBe(
        true,
      );
    }
  });
});
