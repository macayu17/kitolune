import { describe, expect, it } from 'vitest';
import { runMoreStringTool } from './more-string-tools';

const run = (id: string, text: string, values: Record<string, string> = {}) =>
  runMoreStringTool(id, text, { text, ...values })!;

describe('second-batch string tools give correct answers', () => {
  it('converts case', () => {
    expect(run('camel-case', 'user profile ID')).toBe('userProfileId');
    expect(run('snake-case', 'userProfileId')).toBe('user_profile_id');
    expect(run('kebab-case', 'Shipping Address')).toBe('shipping-address');
    expect(run('constant-case', 'maxRetryCount')).toBe('MAX_RETRY_COUNT');
    expect(run('title-case', 'the lord of the rings')).toBe('The Lord of the Rings');
    expect(run('sentence-case', 'HELLO THERE. BYE!')).toBe('Hello there. Bye!');
  });

  it('round-trips encodings', () => {
    expect(run('base32-encoder', 'Hello')).toBe('JBSWY3DP');
    expect(run('base32-encoder', 'JBSWY3DP', { direction: 'decode' })).toBe('Hello');
    expect(run('rot13', run('rot13', 'Kitolune!'))).toBe('Kitolune!');
    expect(run('morse-code', 'sos')).toBe('... --- ...');
    expect(run('morse-code', '... --- ...')).toBe('sos');
    expect(run('binary-converter', run('binary-converter', 'Hé'))).toBe('Hé');
    expect(run('fancy-to-plain-text', run('bold-text-generator', 'Abc 12'))).toBe('Abc 12');
  });

  it('computes numbers and networks', () => {
    expect(run('number-base-converter', 'ff', { from: '16' })).toContain('Decimal: 255');
    expect(run('roman-numerals', '2026')).toBe('MMXXVI');
    expect(run('roman-numerals', 'MCMXCIV')).toBe('1994');
    expect(() => run('roman-numerals', 'IIII')).toThrow();
    const subnet = run('subnet-calculator', '192.168.10.37/26');
    expect(subnet).toContain('Network: 192.168.10.0/26');
    expect(subnet).toContain('Broadcast: 192.168.10.63');
    expect(subnet).toContain('Usable hosts: 62');
    expect(run('ip-converter', '10.0.0.1')).toContain('Integer: 167772161');
    expect(run('percentile-calculator', '1 2 3 4 5')).toContain('P50: 3');
    expect(run('cagr-calculator', '', { start: '100', end: '200', years: '1' })).toContain(
      'CAGR: 100.00%',
    );
    expect(run('px-to-rem', '24')).toBe('24px: 1.5rem');
  });

  it('builds safe data output', () => {
    expect(run('sql-in-clause', "a\nO'Brien\na\n7")).toBe("IN ('a', 'O''Brien', 7)");
    expect(() => run('json-unflatten', '{"__proto__.x":1}')).toThrow();
    expect(JSON.parse(run('json-unflatten', '{"a.b":1}'))).toEqual({ a: { b: 1 } });
    expect(run('json-path', '{"u":[{"n":"Ada"}]}', { path: 'u[0].n' })).toBe('"Ada"');
    expect(run('url-cleaner', 'https://x.com/?a=1&utm_source=y&fbclid=z')).toBe('https://x.com/?a=1');
  });

  it('makes standard ULIDs', () => {
    expect(run('ulid-generator', '')).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });
});
