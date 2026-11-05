export type ConversionUnit = { value: string; label: string; symbol: string; factor: number };
type Converter = {
  title: string;
  from: string;
  to: string;
  units: ConversionUnit[];
};
const unit = (value: string, label: string, symbol: string, factor: number): ConversionUnit => ({
  value,
  label,
  symbol,
  factor,
});

// SI and international customary definitions; US and imperial volumes stay distinct.
export const unitConverters: Record<string, Converter> = {
  'length-converter': {
    title: 'Length',
    from: 'm',
    to: 'ft',
    units: [
      unit('mm', 'Millimeters', 'mm', 0.001),
      unit('cm', 'Centimeters', 'cm', 0.01),
      unit('m', 'Meters', 'm', 1),
      unit('km', 'Kilometers', 'km', 1000),
      unit('in', 'Inches', 'in', 0.0254),
      unit('ft', 'Feet', 'ft', 0.3048),
      unit('yd', 'Yards', 'yd', 0.9144),
      unit('mi', 'Miles', 'mi', 1609.344),
      unit('nmi', 'Nautical miles', 'nmi', 1852),
      unit('um', 'Micrometers', 'µm', 1e-6),
      unit('nm', 'Nanometers', 'nm', 1e-9),
    ],
  },
  'weight-converter': {
    title: 'Weight',
    from: 'kg',
    to: 'lb',
    units: [
      unit('mg', 'Milligrams', 'mg', 1e-6),
      unit('g', 'Grams', 'g', 0.001),
      unit('kg', 'Kilograms', 'kg', 1),
      unit('t', 'Metric tonnes', 't', 1000),
      unit('oz', 'Ounces', 'oz', 0.028349523125),
      unit('lb', 'Pounds', 'lb', 0.45359237),
      unit('st', 'Stones', 'st', 6.35029318),
      unit('ust', 'US short tons', 'US ton', 907.18474),
      unit('ukt', 'Imperial long tons', 'long ton', 1016.0469088),
    ],
  },
  'temperature-converter': {
    title: 'Temperature',
    from: 'c',
    to: 'f',
    units: [
      unit('c', 'Celsius', '°C', 1),
      unit('f', 'Fahrenheit', '°F', 1),
      unit('k', 'Kelvin', 'K', 1),
    ],
  },
  'speed-converter': {
    title: 'Speed',
    from: 'kmh',
    to: 'mph',
    units: [
      unit('ms', 'Meters per second', 'm/s', 1),
      unit('kmh', 'Kilometers per hour', 'km/h', 1 / 3.6),
      unit('mph', 'Miles per hour', 'mph', 0.44704),
      unit('fts', 'Feet per second', 'ft/s', 0.3048),
      unit('kn', 'Knots', 'kn', 1852 / 3600),
    ],
  },
  'area-converter': {
    title: 'Area',
    from: 'm2',
    to: 'ft2',
    units: [
      unit('mm2', 'Square millimeters', 'mm²', 1e-6),
      unit('cm2', 'Square centimeters', 'cm²', 1e-4),
      unit('m2', 'Square meters', 'm²', 1),
      unit('km2', 'Square kilometers', 'km²', 1e6),
      unit('in2', 'Square inches', 'in²', 0.0254 ** 2),
      unit('ft2', 'Square feet', 'ft²', 0.3048 ** 2),
      unit('yd2', 'Square yards', 'yd²', 0.9144 ** 2),
      unit('ac', 'Acres', 'ac', 4046.8564224),
      unit('ha', 'Hectares', 'ha', 10000),
      unit('mi2', 'Square miles', 'mi²', 1609.344 ** 2),
    ],
  },
  'volume-converter': {
    title: 'Volume',
    from: 'l',
    to: 'usgal',
    units: [
      unit('ml', 'Milliliters', 'mL', 0.001),
      unit('l', 'Liters', 'L', 1),
      unit('m3', 'Cubic meters', 'm³', 1000),
      unit('cm3', 'Cubic centimeters', 'cm³', 0.001),
      unit('usgal', 'US gallons', 'US gal', 3.785411784),
      unit('ukgal', 'Imperial gallons', 'imp gal', 4.54609),
      unit('usqt', 'US quarts', 'US qt', 0.946352946),
      unit('uspt', 'US pints', 'US pt', 0.473176473),
      unit('usfloz', 'US fluid ounces', 'US fl oz', 0.0295735295625),
      unit('ukfloz', 'Imperial fluid ounces', 'imp fl oz', 0.0284130625),
      unit('ft3', 'Cubic feet', 'ft³', 28.316846592),
      unit('in3', 'Cubic inches', 'in³', 0.016387064),
    ],
  },
  'bytes-converter': {
    title: 'Data size',
    from: 'b',
    to: 'mib',
    units: [
      unit('bit', 'Bits', 'bit', 1 / 8),
      unit('b', 'Bytes', 'B', 1),
      unit('kb', 'Kilobytes (1,000 B)', 'kB', 1e3),
      unit('mb', 'Megabytes', 'MB', 1e6),
      unit('gb', 'Gigabytes', 'GB', 1e9),
      unit('tb', 'Terabytes', 'TB', 1e12),
      unit('pb', 'Petabytes', 'PB', 1e15),
      unit('kib', 'Kibibytes (1,024 B)', 'KiB', 1024),
      unit('mib', 'Mebibytes', 'MiB', 1024 ** 2),
      unit('gib', 'Gibibytes', 'GiB', 1024 ** 3),
      unit('tib', 'Tebibytes', 'TiB', 1024 ** 4),
      unit('pib', 'Pebibytes', 'PiB', 1024 ** 5),
    ],
  },
};

export function converterFor(id: string, quantity = 'length-converter'): Converter | undefined {
  const key = id === 'unit-converter' ? quantity : id;
  return Object.hasOwn(unitConverters, key) ? unitConverters[key] : undefined;
}
