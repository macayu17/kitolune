import { describe, expect, it } from 'vitest';
import { runStringTool } from '../apps/web/src/lib/string-tools';
import { parseDelimited, writeDelimited } from '../apps/web/src/lib/data-tools';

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

describe('CSV analysis and preparation', () => {
  it('counts data rows, exact repeated rows and empty cells without treating spaces as empty', () => {
    const input = 'name,note,flag\r\n"Ada, A.",,0\r\nLin,"two\nlines", \r\n"Ada, A.","",0';
    expect(runStringTool('csv-analyzer', input, '', '')).toBe(
      'Data rows: 3\nColumns: 3\nEmpty cells: 2\nRepeated rows: 1',
    );
    expect(runStringTool('csv-missing', input, '', '')).toBe(
      'Data rows: 3\n1. "name": 0 empty\n2. "note": 2 empty\n3. "flag": 0 empty',
    );
  });

  it('labels duplicate and multiline headers by position and accepts a header-only table', () => {
    expect(runStringTool('csv-missing', 'name,name,"new\nline"', '', '')).toBe(
      'Data rows: 0\n1. "name": 0 empty\n2. "name": 0 empty\n3. "new\\nline": 0 empty',
    );
  });

  it('picks and reorders columns by position while keeping values, quotes and line breaks', () => {
    const input = '\uFEFFname,note,name\r\nAda,"two\nlines","A, B"';
    expect(runStringTool('csv-column-picker', input, '', '', { columns: '3, 2' })).toBe(
      'name,note\r\n"A, B","two\nlines"',
    );
  });

  it.each(['', '0', '4', '1,', '1e1', '1, 1', '1,2,3,1'])(
    'refuses an invalid column selection (%s)',
    (columns) => {
      expect(() => runStringTool('csv-column-picker', 'a,b,c\n1,2,3', '', '', { columns })).toThrow(
        /column/i,
      );
    },
  );

  it('appends records with matching headers while preserving order, duplicates and empty fields', () => {
    expect(runStringTool('csv-merge', 'a,b\n1,"a,b"', '', '\uFEFFa,b\r\n1,"a,b"\r\n2,')).toBe(
      'a,b\r\n1,"a,b"\r\n1,"a,b"\r\n2,',
    );
    expect(runStringTool('csv-merge', 'a\n1', '', 'a')).toBe('a\r\n1');
  });

  it.each(['b,a\n1,2', 'A,b\n1,2', 'a\n1'])('rejects different merge headers (%s)', (second) => {
    expect(() => runStringTool('csv-merge', 'a,b\n1,2', '', second)).toThrow(/same column names/);
  });

  it('requires the second table and enforces combined size and row limits', () => {
    expect(() => runStringTool('csv-merge', 'a', '', '')).toThrow(/second CSV/);
    expect(() => runStringTool('csv-merge', 'a'.repeat(600_000), '', 'a'.repeat(600_000))).toThrow(
      /together/,
    );
    expect(
      runStringTool('csv-merge', `a\n${'1\n'.repeat(9998)}`, '', 'a\n2').split('\r\n'),
    ).toHaveLength(10_000);
    expect(() => runStringTool('csv-merge', `a\n${'1\n'.repeat(9999)}`, '', 'a\n2')).toThrow(
      /merged table/,
    );
  });

  it('re-encodes delimiters without changing multiline or quoted content', () => {
    expect(
      runStringTool('csv-delimiter-converter', 'name;note\n"Ada; A.";"a|b\nnext"', '', '', {
        from: 'semicolon',
        to: 'pipe',
      }),
    ).toBe('name|note\r\nAda; A.|"a|b\nnext"');
    expect(() =>
      runStringTool('csv-delimiter-converter', 'a,b', '', '', { from: 'comma', to: '__proto__' }),
    ).toThrow(/delimiter/);
  });

  it('keeps empty one-column records and a literal BOM value through another parse', () => {
    const table = [['\uFEFFname'], ['Ada'], ['']];
    expect(writeDelimited(table)).toBe('"\uFEFFname"\r\nAda\r\n""');
    expect(parseDelimited(writeDelimited(table))).toEqual(table);
    expect(
      parseDelimited(runStringTool('csv-column-picker', 'a,b\n2,', '', '', { columns: '2' })),
    ).toEqual([['b'], ['']]);
  });

  it.each([
    'csv-analyzer',
    'csv-missing',
    'csv-column-picker',
    'csv-merge',
    'csv-delimiter-converter',
  ])('rejects malformed, empty and over-wide data in %s', (id) => {
    const options = { columns: '1', from: 'comma', to: 'tab' };
    expect(() => runStringTool(id, '', '', 'a,b', options)).toThrow(/empty/);
    expect(() => runStringTool(id, 'a,b\n"open', '', 'a,b', options)).toThrow(/not closed/);
    expect(() => runStringTool(id, 'x,'.repeat(256) + 'x', '', 'a,b', options)).toThrow(
      /column limit/,
    );
  });
});
