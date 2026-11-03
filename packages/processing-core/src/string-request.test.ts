import { describe, expect, it } from 'vitest';
import { parseStringRequest } from './string-request';

describe('string request trust boundary', () => {
  it('accepts named fields for forms with more than three parameters', () => {
    expect(
      parseStringRequest({
        id: 'unit-price',
        values: { pricea: '10', quantitya: '4', priceb: '12', quantityb: '6' },
      }),
    ).toEqual({
      id: 'unit-price',
      values: { pricea: '10', quantitya: '4', priceb: '12', quantityb: '6' },
    });
  });
  it.each([
    null,
    {},
    { id: 'x', values: [] },
    { id: '../x', values: {} },
    { id: 'x', values: { constructor: 'bad' } },
    { id: 'x', values: { text: 1 } },
    {
      id: 'x',
      values: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`field${i}`, 'value'])),
    },
  ])('rejects malformed or excessive fields', (input) => {
    expect(() => parseStringRequest(input)).toThrow();
  });
  it('bounds combined input size rather than each field separately', () => {
    expect(() =>
      parseStringRequest({
        id: 'x',
        values: { text: 'a'.repeat(600_000), extra: 'b'.repeat(600_000) },
      }),
    ).toThrow(/limit/);
  });
});
