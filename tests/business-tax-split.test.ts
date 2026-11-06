import { describe, expect, it } from 'vitest';
import { runBusinessCalculator } from '../packages/processing-core/src/business-math';
import { runStringTool } from '../apps/web/src/lib/string-tools';

const values = {
  amount: '118',
  rate: '18',
  mode: 'included',
  share: '50',
  namea: 'Component A',
  nameb: 'Component B',
};
describe('tax allocation without jurisdiction assumptions', () => {
  it('separates included tax and reconciles the components', () => {
    const expected =
      'Net amount: 100.00\nTax total: 18.00\nComponent A (50%): 9.00\nComponent B (50%): 9.00\nTotal amount: 118.00';
    expect(runBusinessCalculator('tax-split', values)).toBe(expected);
    expect(runStringTool('tax-split', '', '', '', values)).toBe(expected);
  });
  it('adds tax, accepts fractional rates/shares and keeps names as plain text', () => {
    expect(
      runBusinessCalculator('tax-split', {
        ...values,
        amount: '100',
        rate: '7.125',
        mode: 'added',
        share: '33.3333',
        namea: 'Local',
        nameb: 'Other',
      }),
    ).toBe(
      'Net amount: 100.00\nTax total: 7.13\nLocal (33.3333%): 2.38\nOther (66.6667%): 4.75\nTotal amount: 107.13',
    );
  });
  it('allocates an odd minor unit without creating or losing tax', () => {
    expect(
      runBusinessCalculator('tax-split', { ...values, amount: '0.05', rate: '10', mode: 'added' }),
    ).toBe(
      'Net amount: 0.05\nTax total: 0.01\nComponent A (50%): 0.01\nComponent B (50%): 0.00\nTotal amount: 0.06',
    );
    expect(
      runBusinessCalculator('tax-split', { ...values, amount: '0.01', rate: '100' }),
    ).toContain('Net amount: 0.01\nTax total: 0.00');
  });
  it.each(['0', '100'])('supports a boundary component share of %s percent', (share) => {
    const report = runBusinessCalculator('tax-split', { ...values, share })!;
    expect(report).toContain(
      share === '0'
        ? 'Component A (0%): 0.00\nComponent B (100%): 18.00'
        : 'Component A (100%): 18.00\nComponent B (0%): 0.00',
    );
  });
  it('handles zero tax and large exact amounts', () => {
    expect(runBusinessCalculator('tax-split', { ...values, rate: '0' })).toContain(
      'Tax total: 0.00',
    );
    expect(
      runBusinessCalculator('tax-split', {
        ...values,
        amount: '999999999999.99',
        rate: '100',
        mode: 'added',
      }),
    ).toContain('Total amount: 1999999999999.98');
  });
  it.each([
    { amount: '' },
    { amount: '-1' },
    { amount: '0.001' },
    { amount: 'NaN' },
    { rate: '100.0001' },
    { rate: '-1' },
    { share: '100.0001' },
    { share: '-1' },
    { share: '33.33333' },
    { mode: 'unknown' },
    { namea: 'one:two' },
    { nameb: 'one\ntwo' },
    { namea: 'x'.repeat(41) },
    { namea: 'Tax', nameb: 'tax' },
  ])('rejects invalid allocation fields %j', (change) => {
    expect(() => runBusinessCalculator('tax-split', { ...values, ...change })).toThrow();
  });
});
