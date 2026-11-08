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

describe('design tools use their inputs', () => {
  it('builds a box shadow from the values', () => {
    expect(
      runStringTool('box-shadow-generator', '', '', '', {
        x: '2',
        y: '4',
        blur: '10',
        spread: '1',
        opacity: '30',
      }),
    ).toBe('box-shadow: 2px 4px 10px 1px rgb(0 0 0 / 30%);');
  });
  it('refuses text where a radius belongs', () => {
    expect(runStringTool('border-radius-generator', '24', '', '')).toBe('border-radius: 24px;');
    expect(() => runStringTool('border-radius-generator', 'Harbor', '', '')).toThrow('Radius');
  });
  it('builds a type scale from base and ratio', () => {
    expect(runStringTool('type-scale', '10', '2', '')).toBe(
      '10.0px\n20.0px\n40.0px\n80.0px\n160.0px',
    );
  });
  it('builds valid fluid CSS that reaches both sizes', () => {
    expect(runStringTool('clamp-generator', '16', '32', '360', { wide: '1280' })).toBe(
      'clamp(1rem, 0.6087rem + 1.7391vw, 2rem)',
    );
    expect(() => runStringTool('clamp-generator', '32', '16', '360', { wide: '1280' })).toThrow(
      'Largest size',
    );
  });
  it('scales spacing from the base unit', () => {
    expect(runStringTool('spacing-calculator', '4', '', '')).toBe(
      '4px\n8px\n12px\n16px\n24px\n32px',
    );
  });
  it('refuses a bad hex color', () => {
    expect(() => runStringTool('gradient-generator', 'red', '#000000', '')).toThrow('hex');
  });
  it('keeps whole-number powers exact', () => {
    expect(runStringTool('exponent-calculator', '', '', '', { text: '12', extra: '12' })).toBe(
      '8916100448256',
    );
  });
  it('leaves no empty paragraphs in Markdown', () => {
    expect(runStringTool('markdown-to-html', '# Hi\n\nText', '', '')).toBe(
      '<h1>Hi</h1>\n<p>Text</p>',
    );
  });
  it('measures WCAG contrast without rounding a failure up to a pass', () => {
    expect(runStringTool('contrast-checker', '#000000', '#ffffff', '').split('\n')).toEqual([
      'Contrast ratio: 21.00:1',
      'Normal text: AA pass, AAA pass',
      'Large text: AA pass, AAA pass',
      'Icons and interface parts: pass',
    ]);
    // #777777 on white is 4.48:1, just under the 4.5 needed for normal text.
    const gray = runStringTool('contrast-checker', '#777777', '#ffffff', '');
    expect(gray).toContain('Contrast ratio: 4.47:1');
    expect(gray).toContain('Normal text: AA fail');
    expect(gray).toContain('Large text: AA pass');
    expect(() => runStringTool('contrast-checker', 'navy', '#ffffff', '')).toThrow('hex');
  });
  it('builds real lighter tints', () => {
    expect(runStringTool('palette-generator', '#000000', '', '').split('\n')).toEqual([
      '#000000  base color',
      '#333333  20% lighter',
      '#666666  40% lighter',
      '#999999  60% lighter',
      '#cccccc  80% lighter',
    ]);
  });
});
