import { converterFor } from '@kitolune/tool-registry/unit-converters';
import { readFixedDecimal, formatFixedDecimal, roundedDivision } from '@kitolune/processing-core';

const numericIds = new Set([
  'percentage-calculator',
  'percentage-change',
  'ratio-calculator',
  'tip-calculator',
  'discount-calculator',
  'unit-converter',
  'length-converter',
  'weight-converter',
  'temperature-converter',
  'bytes-converter',
  'date-difference',
  'age-calculator',
  'bmi-calculator',
  'simple-interest',
  'loan-calculator',
  'random-number-generator',
  'dice-roller',
  'aspect-ratio',
  'dpi-calculator',
  'time-calculator',
  'speed-converter',
  'area-converter',
  'volume-converter',
  'statistics-calculator',
  'standard-deviation',
]);

export function readNumber(text: string, label = 'Value'): number {
  const clean = text.trim();
  const value = Number(clean);
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(clean) || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`);
  return value;
}

function finite(value: number): number {
  if (!Number.isFinite(value)) throw new Error('The result is outside the supported number range.');
  return value;
}

function integer(value: number, label: string): number {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} must be a safe whole number.`);
  return value;
}

export function readCalendarDate(text: string): Date {
  const value = new Date(`${text}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(text) ||
    !Number.isFinite(value.getTime()) ||
    value.getUTCFullYear() < 1 ||
    value.toISOString().slice(0, 10) !== text
  )
    throw new Error('Use a valid calendar date in YYYY-MM-DD format.');
  return value;
}

export function commonDivisor(first: number, second: number): number {
  let a = Math.abs(first);
  let b = Math.abs(second);
  while (b) {
    [a, b] = [b, a % b];
  }
  return a;
}

export function randomInteger(minimum: number, maximum: number): number {
  integer(minimum, 'Minimum');
  integer(maximum, 'Maximum');
  if (maximum < minimum) throw new Error('Maximum must be at least the minimum.');
  const width = integer(maximum - minimum + 1, 'Range');
  const span = BigInt(width);
  const cutoff = ((1n << 64n) / span) * span;
  const bytes = new Uint32Array(2);
  let value: bigint;
  do {
    crypto.getRandomValues(bytes);
    value = (BigInt(bytes[0]!) << 32n) | BigInt(bytes[1]!);
  } while (value >= cutoff);
  return minimum + Number(value % span);
}

export function runNumericTool(
  id: string,
  text: string,
  extra: string,
  second: string,
  values: Record<string, string> = {},
): string | undefined {
  if (!numericIds.has(id)) return undefined;
  if (id === 'simple-interest') {
    const principal = readFixedDecimal(text, 2, 'Principal');
    const rate = readFixedDecimal(extra, 4, 'Annual interest');
    const time = readFixedDecimal(second, 4, 'Time');
    const unit = values.timeunit ?? 'years';
    const divisor = unit === 'years' ? 1n : unit === 'months' ? 12n : unit === 'days' ? 365n : 0n;
    if (!divisor) throw new Error('Choose years, months or days.');
    if (principal < 0n || rate < 0n || time < 0n || rate > 10000000n || time > 10000000n * divisor)
      throw new Error(
        'Use nonnegative values, at most 1,000% annual interest and a time equivalent to at most 1,000 years.',
      );
    const interest = roundedDivision(principal * rate * time, 10000000000n * divisor);
    const yearly = roundedDivision(principal * rate, 1000000n);
    return `Total amount: ${formatFixedDecimal(principal + interest, 2)}\nInterest: ${formatFixedDecimal(interest, 2)}\nInterest per year: ${formatFixedDecimal(yearly, 2)}`;
  }
  const converter = converterFor(id, values.quantity);
  if (converter) {
    const value = readNumber(text);
    const from = converter.units.find((unit) => unit.value === (values.from ?? converter.from));
    const to = converter.units.find((unit) => unit.value === (values.to ?? converter.to));
    if (!from || !to) throw new Error('Choose supported units for this measurement.');
    let result: number;
    const temperature =
      id === 'temperature-converter' ||
      (id === 'unit-converter' && values.quantity === 'temperature-converter');
    if (temperature) {
      const celsius =
        from.value === 'c' ? value : from.value === 'f' ? (value - 32) / 1.8 : value - 273.15;
      if (celsius < -273.15) throw new Error('Temperature cannot be below absolute zero (0 K).');
      result =
        from.value === to.value
          ? value
          : to.value === 'c'
            ? celsius
            : to.value === 'f'
              ? celsius * 1.8 + 32
              : celsius + 273.15;
    } else {
      if (value < 0) throw new Error('This measurement cannot be negative.');
      result = value * (from.factor / to.factor);
    }
    finite(result);
    if (value !== 0 && result === 0 && from.value !== to.value && converter.title !== 'Temperature')
      throw new Error('The result is too small for the supported number range.');
    return `${Number(result.toPrecision(12))} ${to.symbol}`;
  }
  if (id === 'unit-converter') throw new Error('Choose a supported measurement.');
  if (id === 'dice-roller') return `${randomInteger(1, 6)}`;
  if (id === 'date-difference')
    return `${(readCalendarDate(extra).getTime() - readCalendarDate(text).getTime()) / 86_400_000} days`;
  if (id === 'age-calculator') {
    const birth = readCalendarDate(text);
    const now = new Date();
    if (birth.getTime() > now.getTime()) throw new Error('Birth date cannot be in the future.');
    const beforeBirthday =
      now.getUTCMonth() < birth.getUTCMonth() ||
      (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
    return `${now.getUTCFullYear() - birth.getUTCFullYear() - Number(beforeBirthday)} years`;
  }
  if (id === 'statistics-calculator' || id === 'standard-deviation') {
    if (!text.trim()) throw new Error('Enter at least one number.');
    const parts = text.split(',');
    if (parts.some((part) => !part.trim()))
      throw new Error('Every list item must contain a number.');
    const values = parts
      .flatMap((part) => part.trim().split(/\s+/))
      .map((part) => readNumber(part));
    const sum = finite(values.reduce((total, value) => total + value, 0));
    const mean = sum / values.length;
    if (id === 'statistics-calculator')
      return `Count: ${values.length}\nSum: ${sum}\nMean: ${mean}`;
    const variance = finite(
      values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length,
    );
    return `Standard deviation: ${Math.sqrt(variance)}`;
  }
  const first = readNumber(text, 'First value');
  const other = readNumber(extra, 'Second value');
  if (id === 'percentage-calculator') return `${finite((first / 100) * other)}`;
  if (id === 'percentage-change') {
    if (first === 0) throw new Error('Percentage change is undefined from zero.');
    return `${finite(((other - first) / Math.abs(first)) * 100).toFixed(2)}%`;
  }
  if (id === 'ratio-calculator' || id === 'aspect-ratio') {
    integer(first, 'First value');
    integer(other, 'Second value');
    if ((first === 0 && other === 0) || (id === 'aspect-ratio' && (first <= 0 || other <= 0)))
      throw new Error('Use a nonzero ratio; image dimensions must be positive.');
    const divisor = commonDivisor(first, other);
    return `${first / divisor}:${other / divisor}`;
  }
  if (id === 'tip-calculator' || id === 'discount-calculator') {
    if (first < 0 || other < 0 || (id === 'discount-calculator' && other > 100))
      throw new Error('Use nonnegative amounts and a discount between 0 and 100 percent.');
    const change = finite((first * other) / 100);
    return id === 'tip-calculator'
      ? `Tip ${change}\nTotal ${finite(first + change)}`
      : `${finite(first - change)}`;
  }
  if (id === 'bmi-calculator') {
    if (first <= 0 || other <= 0) throw new Error('Weight and height must be greater than zero.');
    return finite(first / other ** 2).toFixed(1);
  }
  if (id === 'dpi-calculator') {
    if (first <= 0 || other <= 0) throw new Error('Pixels and inches must be greater than zero.');
    return `${finite(first / other).toFixed(1)} DPI`;
  }
  if (id === 'time-calculator') return `${finite(first + other)} minutes`;
  if (id === 'random-number-generator') return `${randomInteger(first, other)}`;
  const years = readNumber(second, 'Years');
  if (first < 0 || other < 0 || years < 0)
    throw new Error('Principal, rate and years cannot be negative.');
  const months = Math.round(years * 12);
  if (!Number.isSafeInteger(months) || months < 1 || Math.abs(months - years * 12) > 1e-8)
    throw new Error('The term must contain a positive whole number of months.');
  const rate = other / 100 / 12;
  const payment =
    rate === 0 ? first / months : (first * rate) / -Math.expm1(-months * Math.log1p(rate));
  return `${finite(payment).toFixed(2)} a month`;
}
