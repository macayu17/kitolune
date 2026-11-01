import { describe, expect, it } from 'vitest';
import { toolDefinitionSchema } from './schema';
import { releasedTools, tools, toolsWithRoutes } from './tools';

describe('tool registry', () => {
  it('publishes only the milestone routes and keeps every page out of the index', () => {
    expect(tools.map((tool) => tool.id)).toEqual(['merge-pdf', 'pdf-studio', 'encrypt-pdf']);
    expect(tools.every((tool) => tool.indexable === false)).toBe(true);
    expect(releasedTools()).toEqual([]);
    expect(toolsWithRoutes().map((tool) => tool.route)).toEqual(['/pdf/merge/', '/pdf/studio/']);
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
});
