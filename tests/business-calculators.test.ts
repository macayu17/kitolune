import { describe, expect, it } from 'vitest';
import cases from '../data/business-calculator-cases.json';
import { runStringTool } from '../apps/web/src/lib/string-tools';
import { getTool } from '../packages/tool-registry/src/index';
const run = (id: string, values: Record<string, string>) => runStringTool(id, '', '', '', values);
describe('business calculator output contracts', () => {
  it.each(cases)('$id matches independently specified expected results', (example) => {
    const values = Object.fromEntries(
      [...example.fields, ...example.selects].map(([key, , value]) => [key!, value!]),
    );
    expect(run(example.id, values).split('\n\n')[0]).toBe(example.expected);
    expect(() => run(example.id, {})).toThrow();
    const tool = getTool(example.id)!;
    expect(tool.category).toBe('business');
    expect(tool.requiresNetwork).toBe(false);
    expect(tool.parameters!.map((field) => field.key).sort()).toEqual(Object.keys(values).sort());
  });
  it('keeps amortization balances and totals consistent with cent-rounded interest', () => {
    const result = run('mortgage-calculator', {
      principal: '1200',
      rate: '12',
      term: '12',
      termUnit: 'months',
      extra: '0',
    });
    const rows = result
      .split('\n\n')[1]!
      .split('\n')
      .slice(1)
      .map((row) => row.split(','));
    expect(rows[0]).toEqual(['1', '106.62', '94.62', '12.00', '1105.38']);
    expect(rows.at(-1)).toEqual(['12', '106.60', '105.54', '1.06', '0.00']);
    const cents = (value: string) => BigInt(value.replace('.', ''));
    expect(rows.reduce((sum, row) => sum + cents(row[2]!), 0n)).toBe(120000n);
    expect(rows.reduce((sum, row) => sum + cents(row[3]!), 0n)).toBe(7942n);
    expect(rows.reduce((sum, row) => sum + cents(row[1]!), 0n)).toBe(127942n);
    expect(
      run('mortgage-calculator', {
        principal: '1200',
        rate: '0',
        term: '1',
        termUnit: 'years',
        extra: '100',
      }),
    ).toContain('Payoff in months: 6\nTotal interest: 0.00\nTotal paid: 1200.00');
  });
  it('handles tax inclusion, zero returns, annual salary and zero-rate commissions', () => {
    expect(run('vat-calculator', { amount: '100', rate: '20', mode: 'net' })).toContain(
      'Total with tax: 120.00',
    );
    expect(run('roi-calculator', { invested: '100', returned: '0', years: '2' })).toContain(
      'Annualized return: -100.00%',
    );
    expect(
      run('salary-calculator', { mode: 'annual', amount: '72800', hours: '40', weeks: '52' }),
    ).toContain('Hourly rate: 35.00');
    expect(run('commission-calculator', { sale: '10', rate: '0', base: '' })).toContain(
      'Total pay: 0.00',
    );
    expect(run('cpc-calculator', { spend: '0.01', clicks: '100' })).toBe('Cost per click: 0.0001');
  });
  it('writes decimal, Indian, British and yen amounts without discarding digits', () => {
    expect(run('amount-in-words', { amount: '-12.0500', mode: 'words' })).toBe(
      'Minus twelve point zero five zero zero',
    );
    expect(
      run('amount-in-words', {
        amount: '100001.01',
        currency: 'INR',
        numbering: 'indian',
        british: 'yes',
      }),
    ).toBe('one lakh and one rupees and 01/100 (one paisa)');
    expect(run('amount-in-words', { amount: '1', currency: 'JPY' })).toBe('one yen');
    expect(run('amount-in-words', { amount: '1001', mode: 'words', british: 'yes' })).toBe(
      'one thousand and one',
    );
    expect(() => run('amount-in-words', { amount: '1.01', currency: 'JPY' })).toThrow();
    expect(() => run('amount-in-words', { amount: '1.001', currency: 'USD' })).toThrow();
    expect(() => run('amount-in-words', { amount: '<script>', mode: 'words' })).toThrow();
    expect(() => run('amount-in-words', { amount: '1', currency: '__proto__' })).toThrow();
  });
  it.each([
    ['profit-margin', { cost: '1', price: '0' }],
    ['commission-calculator', { sale: '10', rate: '101' }],
    ['salary-calculator', { mode: 'hourly', amount: '5', hours: '169', weeks: '52' }],
    ['roi-calculator', { invested: '0', returned: '1' }],
    ['roi-calculator', { invested: '1', returned: '2', years: '0' }],
    ['roas-calculator', { spend: '0', revenue: '1' }],
    ['ctr-calculator', { impressions: '0', clicks: '1' }],
    ['cpc-calculator', { spend: '1', clicks: '0' }],
    ['freelance-rate-calculator', { income: '100', costs: '1', tax: '100', hours: '1', off: '0' }],
    ['vat-calculator', { amount: '1', rate: '20', mode: 'unknown' }],
    ['mortgage-calculator', { principal: '100', rate: '5', term: '601', termUnit: 'months' }],
    [
      'revenue-calculator',
      { price: '999999999999', units: '999999999999', growth: '0', months: '1' },
    ],
  ] as Array<[string, Record<string, string>]>)('refuses invalid %s boundaries', (id, values) =>
    expect(() => run(id, values)).toThrow(),
  );
});
