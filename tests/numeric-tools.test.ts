import { describe, expect, it, vi } from 'vitest';
import { runStringTool } from '../apps/web/src/lib/string-tools';

describe('numeric utility output audit', () => {
  it.each([
    ['percentage-calculator', '10', '250', '', '25'],
    ['percentage-change', '80', '100', '', '25.00%'],
    ['ratio-calculator', '60', '90', '', '2:3'],
    ['tip-calculator', '200', '15', '', 'Tip 30\nTotal 230'],
    ['discount-calculator', '100', '20', '', '80'],
    ['unit-converter', '10', '', '', '32.8083989501 ft'],
    ['weight-converter', '10', '', '', '22.0462262185 lb'],
    ['temperature-converter', '-40', '', '', '-40 °F'],
    ['date-difference', '2024-02-28', '2024-03-01', '', '2 days'],
    ['bmi-calculator', '72', '1.8', '', '22.2'],
    [
      'simple-interest',
      '1000',
      '5',
      '2',
      'Total amount: 1100.00\nInterest: 100.00\nInterest per year: 50.00',
    ],
    ['loan-calculator', '1200', '0', '1', '100.00 a month'],
    ['loan-calculator', '1200', '12', '1', '106.62 a month'],
    ['aspect-ratio', '1920', '1080', '', '16:9'],
    ['dpi-calculator', '3000', '10', '', '300.0 DPI'],
    ['time-calculator', '90', '30', '', '120 minutes'],
    ['statistics-calculator', '1,2,3', '', '', 'Count: 3\nSum: 6\nMean: 2'],
    ['standard-deviation', '2,4,4,4,5,5,7,9', '', '', 'Standard deviation: 2'],
  ])('%s computes independently specified examples', (id, text, extra, second, expected) => {
    expect(runStringTool(id!, text!, extra!, second!)).toBe(expected);
  });
  it.each([
    ['percentage-calculator', '', '10', ''],
    ['percentage-change', '0', '10', ''],
    ['ratio-calculator', '0', '0', ''],
    ['ratio-calculator', '1.5', '2', ''],
    ['loan-calculator', '1200', '5', '0'],
    ['loan-calculator', '-1200', '5', '1'],
    ['date-difference', '2026-02-30', '2026-03-01', ''],
    ['bmi-calculator', '72', '0', ''],
    ['statistics-calculator', '1,unknown,2', '', ''],
    ['statistics-calculator', '', '', ''],
    ['standard-deviation', '1,,2', '', ''],
  ])(
    '%s rejects invalid input rather than displaying NaN or silently changing it',
    (id, text, extra, second) => {
      expect(() => runStringTool(id!, text!, extra!, second!)).toThrow();
    },
  );
  it('computes age on the calendar birthday rather than dividing by an average year', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
    try {
      expect(runStringTool('age-calculator', '2004-03-01', '', '')).toBe('22 years');
    } finally {
      vi.useRealTimers();
    }
  });
});
