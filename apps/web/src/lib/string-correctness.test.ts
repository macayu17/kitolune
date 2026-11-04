import { describe, expect, it, vi } from 'vitest';
import { runStringTool } from './string-tools';

const run = (id: string, text: string) => runStringTool(id, text, '', '');

describe('existing conversion tools preserve data', () => {
  it('rejects random samples that would bias generated passwords', () => {
    let samples = 0;
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      if (array)
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).fill(samples++ ? 0 : 255);
      return array;
    });
    try {
      expect(run('password-generator', '')).toBe('A'.repeat(16));
    } finally {
      random.mockRestore();
    }
  });
  it('keeps every byte in binary/hex round trips', () => {
    expect(run('binary-to-hex', '0000000100000010')).toBe('01 02');
    expect(run('hex-to-binary', run('binary-to-hex', '0000000100000010'))).toBe(
      '00000001 00000010',
    );
    expect(run('binary-to-hex', '00000000 11111111')).toBe('00 ff');
  });
  it.each(['10200001', 'hello', '111', '000000001'])('refuses malformed binary %s', (text) => {
    expect(() => run('binary-to-hex', text)).toThrow('8-bit');
  });
  it.each(['abc', '0a zz ff', '41zz42', 'f'])(
    'refuses malformed hex %s without dropping data',
    (text) => {
      expect(() => run('hex-to-binary', text)).toThrow('hexadecimal');
      expect(() => run('hex-to-text', text)).toThrow('hexadecimal');
    },
  );
  it('decodes valid Unicode and refuses invalid UTF-8 instead of replacing bytes', () => {
    expect(run('hex-to-text', '48 69 20 f0 9f 8c 99')).toBe('Hi 🌙');
    expect(() => run('hex-to-text', 'ff')).toThrow('UTF-8');
    expect(() => run('base64-decode', '/w==')).toThrow('UTF-8');
  });
  it('supports trimmed short and full hex colors and rejects incomplete colors', () => {
    expect(run('color-converter', '#fff')).toBe('rgb(255, 255, 255)');
    expect(run('color-converter', ' #ff0000 ')).toBe('rgb(255, 0, 0)');
    expect(run('color-converter', 'abc')).toBe('rgb(170, 187, 204)');
    for (const color of ['#zzzzzz', '#1234567', '#12', '#1234'])
      expect(() => run('color-converter', color)).toThrow('hex color');
  });
  it('includes later table columns and preserves nested values and delimiters', () => {
    expect(run('json-to-table', '[{"name":"Ada"},{"name":"Lin","extra":3}]')).toBe(
      'name | extra\nAda | \nLin | 3',
    );
    expect(run('json-to-table', '[{"nested":{"x":1},"note":"a|b"}]')).toBe(
      'nested | note\n{"x":1} | "a|b"',
    );
    for (const value of ['42', '[]', '[1]', 'null'])
      expect(() => run('json-to-table', value)).toThrow('array of objects');
  });
  it('flattens one level without dropping empty values or overwriting a key', () => {
    expect(
      JSON.parse(run('json-flatten', '{"empty":{},"list":[],"keep":false,"nested":{"a":1}}')),
    ).toEqual({ empty: {}, list: [], keep: false, 'nested.a': 1 });
    expect(() => run('json-flatten', '42')).toThrow('JSON object');
    expect(() => run('json-flatten', '{"a.b":1,"a":{"b":2}}')).toThrow('duplicate keys');
    expect(Object.hasOwn(JSON.parse(run('json-flatten', '{"__proto__":{}}')), '__proto__')).toBe(
      true,
    );
  });
});
