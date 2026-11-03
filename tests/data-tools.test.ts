import { describe, expect, it } from 'vitest';
import { runStringTool } from '../apps/web/src/lib/string-tools';

describe('delimited data output correctness', () => {
  it('reads quoted commas, escaped quotes and multiline fields without dropping data', () => {
    const input = 'name,note\r\n"Ada, A.","said ""hello""\r\nnext line"';
    expect(JSON.parse(runStringTool('csv-to-json', input, '', ''))).toEqual([
      { name: 'Ada, A.', note: 'said "hello"\r\nnext line' },
    ]);
  });
  it('exports all JSON object keys and quotes values for an independent CSV reader', () => {
    const input = JSON.stringify([
      { name: 'Ada, A.', note: 'a"b\nc' },
      { name: 'Lin', added: 3 },
    ]);
    const output = runStringTool('json-to-csv', input, '', '');
    expect(output).toBe('name,note,added\r\n"Ada, A.","a""b\nc",\r\nLin,,3');
    expect(JSON.parse(runStringTool('csv-to-json', output, '', ''))).toEqual([
      { name: 'Ada, A.', note: 'a"b\nc', added: '' },
      { name: 'Lin', note: '', added: '3' },
    ]);
  });
  it('converts delimiters without changing commas or tabs within quoted cells', () => {
    expect(runStringTool('csv-to-tsv', 'name,note\nAda,"a,b\tc"', '', '')).toBe(
      'name\tnote\r\nAda\t"a,b\tc"',
    );
    expect(runStringTool('tsv-to-csv', 'name\tnote\nAda\ta,b', '', '')).toBe(
      'name,note\r\nAda,"a,b"',
    );
  });
  it('normalizes formatting without trimming meaningful cell content', () => {
    expect(runStringTool('csv-formatter', 'name,note\n Ada ," a,b "', '', '')).toBe(
      'name,note\r\n Ada ," a,b "',
    );
  });
  it('sorts complete records by the first column, preserving the header', () => {
    expect(
      runStringTool('csv-sort-filter', 'name,note\nZed,z\n"Ada, A.","two\nlines"', '', ''),
    ).toBe('name,note\r\n"Ada, A.","two\nlines"\r\nZed,z');
  });
  it('finds duplicate records rather than fragments of multiline cells', () => {
    expect(runStringTool('csv-duplicate-rows', 'a,b\n1,"x\ny"\n1,"x\ny"', '', '')).toBe(
      'a,b\r\n1,"x\ny"',
    );
  });
  it.each(['a,b\n"unterminated,x', 'a,b\nx', 'a,b\n"x"extra,y', 'a,b\nx,y,z'])(
    'refuses malformed data: %s',
    (input) => {
      expect(() => runStringTool('csv-to-json', input, '', '')).toThrow();
    },
  );
  it('refuses duplicate headers instead of overwriting a JSON property', () => {
    expect(() => runStringTool('csv-to-json', 'a,a\n1,2', '', '')).toThrow(/unique/i);
  });
  it('rejects empty input, incompatible JSON and oversized data', () => {
    expect(() => runStringTool('csv-to-json', '', '', '')).toThrow(/empty/i);
    expect(() => runStringTool('json-to-csv', '[1,2]', '', '')).toThrow(/objects/i);
    expect(() => runStringTool('csv-to-json', 'a'.repeat(1_048_577), '', '')).toThrow(/limit/i);
  });
});
