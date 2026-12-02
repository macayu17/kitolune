import { asyncStringTools } from '../lib/crypto-string-tools';
import { describe, expect, it } from 'vitest';
import { tools } from '@kitolune/tool-registry';
import { runStringTool } from '../lib/string-tools';

describe('utility dispatch', () => {
  it('refuses unknown tools instead of returning unchanged input', () => {
    expect(() => runStringTool('not-a-tool', 'private text', '', '')).toThrow('not available');
  });

  it('has an operation for every available string utility', () => {
    for (const tool of tools.filter(
      (tool) =>
        ['text', 'developer', 'data', 'design', 'utilities'].includes(tool.category) &&
        tool.status === 'implemented' &&
        tool.engineId === 'strings' &&
        !asyncStringTools.has(tool.id),
    )) {
      try {
        runStringTool(tool.id, '10', '2', '1');
      } catch (caught) {
        // Invalid example input is allowed; missing dispatch is not.
        expect(String(caught), tool.id).not.toContain('This tool is not available yet.');
      }
    }
  });
});
