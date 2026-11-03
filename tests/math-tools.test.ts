import { describe, expect, it } from 'vitest';
import { runStringTool } from '../apps/web/src/lib/string-tools';

const run = (id: string, values: Record<string, string>) => runStringTool(id, '', '', '', values);

describe('math expansion output contracts', () => {
  it.each([
    ['prime-checker', { text: '12' }, 'Prime: No\nPrime factors: 2 × 2 × 3\nNext prime: 13'],
    ['prime-checker', { text: '2' }, 'Prime: Yes\nPrime factors: 2\nNext prime: 3'],
    ['gcd-lcm', { text: '12', extra: '18' }, 'GCD: 6\nLCM: 36'],
    ['gcd-lcm', { text: '0', extra: '0' }, 'GCD: 0\nLCM: 0'],
    ['factorial-calculator', { text: '0' }, '1'],
    ['factorial-calculator', { text: '25' }, '15511210043330985984000000'],
    ['exponent-calculator', { text: '2', extra: '-3', operation: 'power' }, '0.125'],
    ['exponent-calculator', { text: '-8', extra: '3', operation: 'root' }, '-2'],
    ['logarithm-calculator', { text: '8', extra: '2' }, '3'],
    ['logarithm-calculator', { text: '2.718281828459045', extra: 'e' }, '1'],
    [
      'modulo-calculator',
      { text: '-7', extra: '3' },
      'Modulo: 2\nRemainder: -1\nTruncated quotient: -2',
    ],
    ['quadratic-solver', { text: '1', extra: '-3', second: '2' }, 'Roots: 1, 2'],
    ['quadratic-solver', { text: '1', extra: '0', second: '1' }, 'Roots: 0 + 1i, 0 - 1i'],
    ['quadratic-solver', { text: '0', extra: '2', second: '-4' }, 'Root: 2'],
    ['fraction-calculator', { text: '1/2', extra: '1/3', operation: '+' }, '5/6'],
    ['fraction-calculator', { text: '-1/2', extra: '2/3', operation: '/' }, '-3/4'],
    ['weighted-average', { text: '80,90', extra: '1,3' }, '87.5'],
    [
      'proportion-calculator',
      { text: '2', extra: '3', second: '4' },
      'Simplified ratio: 2:3\nx = 6',
    ],
    [
      'unit-price',
      { pricea: '10', quantitya: '4', priceb: '12', quantityb: '6' },
      'Pack A: 2.5 per unit\nPack B: 2 per unit\nBetter value: Pack B',
    ],
    [
      'resolution-calculator',
      { text: '1920', extra: '1080', diagonal: '24' },
      'Pixels: 2073600\nMegapixels: 2.07\nAspect ratio: 16:9\nPixel density: 91.8 PPI',
    ],
    [
      'duration-calculator',
      { text: '1h 30m + 2:20:00' },
      'Total seconds: 13800\nISO 8601: PT3H50M',
    ],
    ['duration-calculator', { text: '1d + 0.5s' }, 'Total seconds: 86400.5\nISO 8601: P1DT0.5S'],
    [
      'working-days',
      { text: '2026-11-02', extra: '2026-11-08', holidays: '2026-11-04\n2026-11-07\n2026-11-04' },
      '4 working days',
    ],
    ['add-days', { text: '2024-02-28', extra: '2' }, '2024-03-01'],
  ] as [string, Record<string, string>, string][])(
    '%s produces the promised result',
    (id, values, expected) => {
      expect(run(id, values)).toBe(expected);
    },
  );
  it.each([
    ['prime-checker', { text: '1000000001' }],
    ['gcd-lcm', { text: '1.5', extra: '3' }],
    ['factorial-calculator', { text: '1001' }],
    ['exponent-calculator', { text: '-4', extra: '2', operation: 'root' }],
    ['logarithm-calculator', { text: '8', extra: '1' }],
    ['modulo-calculator', { text: '7', extra: '0' }],
    ['quadratic-solver', { text: '1e308', extra: '1e308', second: '1e308' }],
    ['quadratic-solver', { text: '1e-320', extra: '1e-320', second: '1e-320' }],
    ['fraction-calculator', { text: '1/2', extra: '0/1', operation: '/' }],
    ['weighted-average', { text: '1,2', extra: '1' }],
    ['proportion-calculator', { text: '0', extra: '3', second: '4' }],
    ['unit-price', { pricea: '10', quantitya: '0', priceb: '12', quantityb: '6' }],
    ['resolution-calculator', { text: '-1920', extra: '1080' }],
    ['duration-calculator', { text: '1:99:00' }],
    ['working-days', { text: '2026-11-08', extra: '2026-11-02' }],
    ['add-days', { text: '2026-02-30', extra: '1' }],
  ] as [string, Record<string, string>][])(
    '%s refuses unsupported or invalid values',
    (id, values) => {
      expect(() => run(id, values)).toThrow();
    },
  );
});
