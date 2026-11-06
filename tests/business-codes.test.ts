import { describe, expect, it } from 'vitest';
import { BarcodeFormat } from '@zxing/library';
import { decodeCode, rasterCode } from './support/code-decoder';
import { codeContent, renderBusinessCode } from '../apps/web/src/lib/business-codes';

describe('local business codes', () => {
  const modes: [string, Record<string, string>][] = [
    ['url', { url: 'https://example.test/private-73192846?q=one#two' }],
    ['text', { text: 'Café हिन्दी 👋 <script>alert(1)</script>' }],
    ['wifi', { ssid: 'Private;network', password: 'a:b\\c', security: 'WPA', hidden: 'true' }],
    ['email', { email: 'person@example.test', subject: 'A&B', body: 'First\nSecond' }],
    ['phone', { phone: '+1 (555) 123-4567' }],
    ['sms', { phone: '+15551234567', body: 'hello:there' }],
    [
      'contact',
      {
        first: 'Synthetic',
        last: 'Example;Test',
        organization: 'A,B',
        email: 'person@example.test',
      },
    ],
    ['location', { latitude: '-90', longitude: '180' }],
  ];
  it.each(modes)(
    'independently decodes %s at each error-correction level',
    async (mode, fields) => {
      for (const ecc of ['L', 'M', 'Q', 'H']) {
        const result = renderBusinessCode('qr-code-generator', {
          fields: JSON.stringify(fields),
          mode,
          ecc,
        });
        expect(await decodeCode(Buffer.from(result.svg))).toBe(codeContent(mode, fields));
        expect(result.width).toBe(result.height);
        expect(result.svg).not.toContain('<script>');
      }
    },
  );
  it.each([
    ['code128', 'Kitolune-42_[]^FNC1', BarcodeFormat.CODE_128],
    ['ean13', '5901234123457', BarcodeFormat.EAN_13],
    ['ean8', '96385074', BarcodeFormat.EAN_8],
    ['upca', '036000291452', BarcodeFormat.UPC_A],
    ['code39', 'KITOLUNE42', BarcodeFormat.CODE_39],
  ] as const)(
    'independently decodes %s with readable text on and off',
    async (format, value, decoder) => {
      for (const showtext of ['true', 'false']) {
        const result = renderBusinessCode('barcode-generator', {
          fields: JSON.stringify({ value }),
          format,
          showtext,
        });
        expect(await decodeCode(Buffer.from(result.svg), decoder)).toBe(value);
      }
    },
  );
  it('folds contact lines at UTF-8 boundaries and escapes vCard separators', async () => {
    const content = codeContent('contact', {
      first: 'é'.repeat(50),
      last: 'One;Two',
      organization: 'A,B\\C',
    });
    expect(content).toContain('One\\;Two');
    expect(content).toContain('ORG:A\\,B\\\\C');
    expect(content.split('\r\n').every((line) => Buffer.byteLength(line) <= 75)).toBe(true);
    const result = renderBusinessCode('vcard-qr', {
      fields: JSON.stringify({ first: 'é'.repeat(50) }),
    });
    expect(await decodeCode(Buffer.from(result.svg), BarcodeFormat.QR_CODE, false)).toBe(
      result.content,
    );
  });
  it.each([
    ['url', { url: 'javascript:alert(1)' }],
    ['url', { url: 'https://user:pass@example.test' }],
    ['text', { text: '' }],
    ['text', { text: 'a'.repeat(1801) }],
    ['text', { text: 'a\u0000b' }],
    ['wifi', { ssid: 'x', security: 'unknown' }],
    ['email', { email: 'a?b@example.test' }],
    ['phone', { phone: 'abc' }],
    ['contact', { organization: 'x' }],
    ['location', { latitude: '91', longitude: '10' }],
    ['location', { latitude: '1', longitude: 'NaN' }],
  ] as [string, Record<string, string>][])('rejects invalid %s content', (mode, fields) => {
    expect(() => codeContent(mode, fields)).toThrow();
  });
  it.each([
    { format: 'ean13', value: '5901234123458' },
    { format: 'upca', value: '036000291453' },
    { format: 'ean8', value: '96385075' },
    { format: 'ean13', value: '123' },
    { format: 'code39', value: 'lower' },
    { format: 'code128', value: 'हिन्दी' },
    { format: 'code128', value: 'a'.repeat(81) },
  ])('rejects bad barcode $format $value', ({ format, value }) => {
    expect(() =>
      renderBusinessCode('barcode-generator', { format, fields: JSON.stringify({ value }) }),
    ).toThrow();
  });
  it('rejects invalid colors, contrast, dimensions and request objects', () => {
    const base = { fields: JSON.stringify({ text: 'hello' }), mode: 'text' };
    for (const options of [
      { foreground: 'red' },
      { foreground: '#ffffff' },
      { quiet: '0' },
      { scale: '7' },
      { ecc: 'X' },
      { fields: '[]' },
      { fields: '{"text":1}' },
    ] as Record<string, string>[])
      expect(() => renderBusinessCode('qr-code-generator', { ...base, ...options })).toThrow();
  });
  it('independently decodes rounded modules and dark colored codes', async () => {
    const result = renderBusinessCode('qr-code-generator', {
      fields: JSON.stringify({ text: 'Rounded modules 73192846' }),
      mode: 'text',
      dots: 'true',
      foreground: '#242b36',
      background: '#f5f2e9',
    });
    expect(await decodeCode(Buffer.from(result.svg), BarcodeFormat.QR_CODE, false)).toBe(
      result.content,
    );
  });
  it('preserves exactly four quiet-zone modules at every supported scale', async () => {
    for (const scale of ['1', '3', '6']) {
      const result = renderBusinessCode('qr-code-generator', {
        fields: JSON.stringify({ text: 'Quiet zone' }),
        mode: 'text',
        scale,
        quiet: '4',
      });
      const { data, info } = await rasterCode(Buffer.from(result.svg));
      let left = info.width;
      let top = info.height;
      for (let y = 0; y < info.height; y++)
        for (let x = 0; x < info.width; x++)
          if (data[(y * info.width + x) * 4]! < 100) {
            left = Math.min(left, x);
            top = Math.min(top, y);
          }
      expect(left).toBe(8 * Number(scale));
      expect(top).toBe(left);
      expect(await decodeCode(Buffer.from(result.svg))).toBe('Quiet zone');
    }
  });
});
