import { describe, expect, it } from 'vitest';
import {
  readFixedDecimal,
  formatFixedDecimal,
  roundedDivision,
  runBusinessCalculator,
} from './business-math';

describe('business decimal arithmetic', () => {
  it('keeps decimal money exact and rounds half away from zero', () => {
    expect(readFixedDecimal('0.10', 2, 'Cost') + readFixedDecimal('0.20', 2, 'Cost')).toBe(30n);
    expect(formatFixedDecimal(-12345n, 2)).toBe('-123.45');
    expect(formatFixedDecimal(5n, 3)).toBe('0.005');
    expect(roundedDivision(5n, 2n)).toBe(3n);
    expect(roundedDivision(-5n, 2n)).toBe(-3n);
    for (const input of ['1,000', '1e3', 'NaN', 'Infinity', '', '1.001', '9'.repeat(100)])
      expect(() => readFixedDecimal(input, 2, 'Cost')).toThrow();
    expect(() => roundedDivision(1n, 0n)).toThrow();
  });
  it('distinguishes profit margin and markup, including losses and zero cost', () => {
    expect(runBusinessCalculator('profit-margin', { cost: '60', price: '100' })).toContain(
      'Margin: 40.00%\nMarkup: 66.67%',
    );
    expect(runBusinessCalculator('profit-margin', { cost: '100', price: '60' })).toContain(
      'Profit: -40.00\nMargin: -66.67%',
    );
    expect(runBusinessCalculator('profit-margin', { cost: '0', price: '10' })).toContain(
      'not defined',
    );
  });
  it('rounds break-even units up and refuses nonpositive contribution', () => {
    expect(
      runBusinessCalculator('break-even-calculator', { fixed: '100', price: '10', variable: '7' }),
    ).toContain('Whole units: 34\nRevenue at 34 units: 340.00');
    expect(
      runBusinessCalculator('break-even-calculator', { fixed: '0', price: '10', variable: '7' }),
    ).toContain('Whole units: 0');
    expect(() =>
      runBusinessCalculator('break-even-calculator', { fixed: '100', price: '7', variable: '7' }),
    ).toThrow('greater');
  });
  it('projects the selected period including the current month without compounded rounding drift', () => {
    expect(
      runBusinessCalculator('revenue-calculator', {
        price: '10',
        units: '100',
        discount: '10',
        growth: '0',
        months: '1',
      }),
    ).toBe(
      'Current revenue: 900.00\nProjected total (1 month): 900.00\nFinal month revenue: 900.00',
    );
    expect(
      runBusinessCalculator('revenue-calculator', {
        price: '10',
        units: '100',
        growth: '10',
        months: '2',
      }),
    ).toBe(
      'Current revenue: 1000.00\nProjected total (2 months): 2100.00\nFinal month revenue: 1100.00',
    );
    expect(
      runBusinessCalculator('revenue-calculator', {
        price: '29',
        units: '1200',
        growth: '5',
        months: '12',
      }),
    ).toBe(
      'Current revenue: 34800.00\nProjected total (12 months): 553916.00\nFinal month revenue: 59519.81',
    );
    expect(
      runBusinessCalculator('revenue-calculator', {
        price: '10',
        units: '100',
        growth: '-100',
        months: '2',
      }),
    ).toContain('Final month revenue: 0.00');
    expect(
      runBusinessCalculator('revenue-calculator', {
        price: '10',
        units: '1.5',
        growth: '0',
        months: '1',
      }),
    ).toContain('Current revenue: 15.00');
    expect(() =>
      runBusinessCalculator('revenue-calculator', {
        price: '10',
        units: '100',
        growth: '1',
        months: '121',
      }),
    ).toThrow();
  });
  it('checks conversion denominators while allowing repeated conversion events', () => {
    expect(runBusinessCalculator('conversion-rate', { visitors: '200', conversions: '25' })).toBe(
      'Conversion rate: 12.50%\nVisitors per conversion: 8.0000',
    );
    for (const fields of [
      { visitors: '0', conversions: '0' },
      { visitors: '2', conversions: '1.5' },
    ])
      expect(() => runBusinessCalculator('conversion-rate', fields)).toThrow();
    expect(runBusinessCalculator('conversion-rate', { visitors: '2', conversions: '3' })).toContain(
      'Conversion rate: 150.00%',
    );
  });
  it('calculates CPM without confusing impressions with thousands', () => {
    expect(runBusinessCalculator('cpm-calculator', { spend: '50', impressions: '25000' })).toBe(
      'Cost per 1,000 impressions: 2.0000',
    );
    expect(runBusinessCalculator('cpm-calculator', { spend: '0.01', impressions: '100000' })).toBe(
      'Cost per 1,000 impressions: 0.0001',
    );
    expect(() =>
      runBusinessCalculator('cpm-calculator', { spend: '-1', impressions: '1000' }),
    ).toThrow();
  });
});
