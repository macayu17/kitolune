import { describe, expect, it } from 'vitest';
import { runStringTool } from '../apps/web/src/lib/string-tools';
import { unitConverters, getTool } from '../packages/tool-registry/src/index';

const convert = (id: string, value: string, from: string, to: string, quantity?: string) =>
  runStringTool(id, value, '', '', { from, to, ...(quantity ? { quantity } : {}) });

describe('multi-unit conversions', () => {
  it.each([
    ['length-converter', '1', 'mi', 'm', '1609.344 m'],
    ['length-converter', '12', 'in', 'ft', '1 ft'],
    ['weight-converter', '1', 'lb', 'g', '453.59237 g'],
    ['weight-converter', '1', 't', 'kg', '1000 kg'],
    ['temperature-converter', '32', 'f', 'c', '0 °C'],
    ['temperature-converter', '0', 'k', 'c', '-273.15 °C'],
    ['temperature-converter', '-459.67', 'f', 'k', '0 K'],
    ['temperature-converter', '100', 'c', 'k', '373.15 K'],
    ['speed-converter', '60', 'mph', 'kmh', '96.56064 km/h'],
    ['speed-converter', '1', 'kn', 'kmh', '1.852 km/h'],
    ['area-converter', '1', 'ha', 'm2', '10000 m²'],
    ['area-converter', '1', 'ac', 'ft2', '43560 ft²'],
    ['volume-converter', '1', 'usgal', 'l', '3.785411784 L'],
    ['volume-converter', '1', 'ukgal', 'l', '4.54609 L'],
    ['bytes-converter', '1', 'mib', 'b', '1048576 B'],
    ['bytes-converter', '1', 'mb', 'b', '1000000 B'],
    ['bytes-converter', '8', 'bit', 'b', '1 B'],
    ['bytes-converter', '0.5', 'kib', 'b', '512 B'],
  ])('%s: %s %s → %s', (id, value, from, to, result) => {
    expect(convert(id!, value!, from!, to!)).toBe(result);
  });

  it('lets the general converter switch measurements and rejects mismatched units', () => {
    expect(convert('unit-converter', '300', 'k', 'c', 'temperature-converter')).toBe('26.85 °C');
    expect(convert('unit-converter', '1000', 'g', 'kg', 'weight-converter')).toBe('1 kg');
    expect(() => convert('unit-converter', '1', 'm', 'kg', 'length-converter')).toThrow(
      /supported units/,
    );
    expect(() => convert('unit-converter', '1', 'm', 'ft', '__proto__')).toThrow(
      /supported measurement/,
    );
  });

  it('covers every published unit in both directions and keeps schema options synchronized', () => {
    for (const [id, definition] of Object.entries(unitConverters)) {
      const options = getTool(id)!.parameters!.find((field) => field.key === 'from')!.options!;
      expect(options.map((option) => option.value)).toEqual(
        definition.units.map((unit) => unit.value),
      );
      for (const from of definition.units)
        for (const to of definition.units) {
          const result = convert(id, '300', from.value, to.value);
          expect(Number.parseFloat(result)).toBeGreaterThan(0);
          const back = convert(id, result.split(' ')[0]!, to.value, from.value);
          expect(Number.parseFloat(back)).toBeCloseTo(300, 6);
        }
    }
  });

  it.each([
    ['length-converter', '', 'm', 'ft'],
    ['length-converter', 'NaN', 'm', 'ft'],
    ['length-converter', '-1', 'm', 'ft'],
    ['bytes-converter', '-1', 'b', 'bit'],
    ['temperature-converter', '-0.01', 'k', 'c'],
    ['temperature-converter', '-273.16', 'c', 'f'],
    ['temperature-converter', '-459.68', 'f', 'k'],
    ['length-converter', '1e308', 'mi', 'nm'],
    ['length-converter', '5e-324', 'nm', 'km'],
    ['length-converter', '1', '__proto__', 'm'],
  ])('rejects invalid %s value %s', (id, value, from, to) => {
    expect(() => convert(id!, value!, from!, to!)).toThrow();
  });
});
