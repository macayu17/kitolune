import { describe, expect, it } from 'vitest';
import { runStringTool } from './string-tools';

describe('text codecs', () => {
  it('encodes and decodes Unicode as Base64', () => {
    const text = 'héllo ☺';
    const encoded = runStringTool('base64-encode', text, '', '');
    expect(encoded).toBe(Buffer.from(text, 'utf8').toString('base64'));
    expect(runStringTool('base64-decode', encoded, '', '')).toBe(text);
    expect(runStringTool('base64-encode', 'hi', '', '')).toBe('aGk=');
    expect(runStringTool('base64-decode', 'aGk=', '', '')).toBe('hi');
    expect(() => runStringTool('base64-decode', '****', '', '')).toThrow(/could not be decoded/i);
  });

  it('reads a JWT header and payload and does not check the signature', () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'Kitolune', name: 'héllo' })).toString(
      'base64url',
    );
    const decoded = runStringTool('jwt-decoder', `${header}.${payload}.sig`, '', '');
    expect(decoded).toContain('Header');
    expect(decoded).toContain('"alg": "none"');
    expect(decoded).toContain('Payload');
    expect(decoded).toContain('"name": "héllo"');
    expect(decoded.endsWith('The signature is not checked.')).toBe(true);
    expect(runStringTool('jwt-decoder', 'only-one-part', '', '')).toBe(
      'Paste a JWT with two dots.',
    );
    expect(() => runStringTool('jwt-decoder', '@@.@@.sig', '', '')).toThrow(/could not be read/i);
  });

  it('compares JSON values without depending on key order', () => {
    const left = '{"b":1,"a":{"d":true,"c":[1,2]}}';
    const right = '{"a":{"c":[1,2],"d":true},"b":1}';
    expect(runStringTool('json-diff', left, '', right)).toBe('The JSON values match.');
    expect(runStringTool('json-diff', '[1,2]', '', '[2,1]')).toBe('The JSON values differ.');
    expect(() => runStringTool('json-diff', '{', '', '{}')).toThrow(/JSON/);
  });
});
