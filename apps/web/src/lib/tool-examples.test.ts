import { asyncStringTools, runAsyncStringTool } from './crypto-string-tools';
import { describe, expect, it } from 'vitest';
import { tools } from '@kitolune/tool-registry';
import { runStringTool, textStats } from './string-tools';
import { toolExamples } from './tool-examples';

describe('tool examples', () => {
  it.each(Object.entries(toolExamples))('%s example produces a result', async (id, example) => {
    const tool = tools.find((item) => item.id === id);
    expect(tool, `${id} is not in the registry`).toBeDefined();
    const values = {
      ...Object.fromEntries(
        (tool!.parameters ?? []).map((field) => [
          field.key,
          field.defaultValue ?? field.options?.[0]?.value ?? '',
        ]),
      ),
      ...example,
    };
    const { text = '', extra = '', second = '' } = values;
    const result = asyncStringTools.has(id)
      ? await runAsyncStringTool(id, text, values)
      : runStringTool(id, text, extra, second, values);
    expect(result.trim()).not.toBe('');
  });

  it('counters lead with their own figure and keep the full set', () => {
    const stats = textStats('One two. Three!\n\nFour', 'Sentences').split('\n');
    expect(stats[0]).toBe('Sentences: 3');
    expect(stats).toContain('Words: 4');
    expect(stats).toContain('Paragraphs: 2');
    expect(stats).toContain('Unique words: 4');
  });

  it('timestamp converter accepts seconds, milliseconds and dates', () => {
    for (const input of ['1764671400', '1764671400000', '2025-12-02T10:30:00Z'])
      expect(runStringTool('timestamp-converter', input, '', '')).toContain(
        'ISO 8601 (UTC): 2025-12-02T10:30:00.000Z',
      );
    expect(() => runStringTool('timestamp-converter', 'not a date', '', '')).toThrow();
  });
});
