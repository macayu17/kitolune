import { commonDivisor, readCalendarDate, readNumber } from './numeric-tools';

const ids = new Set([
  'prime-checker',
  'gcd-lcm',
  'factorial-calculator',
  'exponent-calculator',
  'logarithm-calculator',
  'modulo-calculator',
  'quadratic-solver',
  'fraction-calculator',
  'weighted-average',
  'proportion-calculator',
  'unit-price',
  'resolution-calculator',
  'duration-calculator',
  'working-days',
  'add-days',
]);
const DAY = 86_400_000;

function display(value: number): string {
  if (!Number.isFinite(value))
    throw new Error('The result is outside the supported real-number range.');
  return `${Number(value.toPrecision(12))}`;
}
function whole(value: number, label = 'Value'): number {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} must be a safe whole number.`);
  return value;
}
function list(text: string): number[] {
  if (!text.trim()) throw new Error('Enter a nonempty list of numbers.');
  const parts = text.split(',');
  if (parts.some((part) => !part.trim())) throw new Error('Every list item must contain a number.');
  return parts.flatMap((part) => part.trim().split(/\s+/)).map((part) => readNumber(part));
}
function prime(value: number): boolean {
  if (value < 2) return false;
  if (value % 2 === 0) return value === 2;
  for (let divisor = 3; divisor * divisor <= value; divisor += 2)
    if (value % divisor === 0) return false;
  return true;
}
function bigGcd(first: bigint, second: bigint): bigint {
  let a = first < 0n ? -first : first;
  let b = second < 0n ? -second : second;
  while (b) [a, b] = [b, a % b];
  return a;
}
function fraction(text: string): [bigint, bigint] {
  const parts = text
    .trim()
    .split('/')
    .map((part) => part.trim());
  if (parts.length > 2 || parts.some((part) => !/^[+-]?\d{1,1000}$/.test(part)))
    throw new Error('Use an integer or a/b, with at most 1000 digits per integer.');
  const numerator = BigInt(parts[0]!);
  const denominator = BigInt(parts[1] ?? '1');
  if (denominator === 0n) throw new Error('A fraction denominator cannot be zero.');
  return [numerator, denominator];
}
function durationMilliseconds(text: string): number {
  let term = text.trim();
  const sign = term.startsWith('-') ? -1 : 1;
  if (sign < 0) term = term.slice(1).trim();
  let seconds = 0;
  if (/^\d+:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(term)) {
    const [hours, minutes, remainder = 0] = term.split(':').map(Number);
    if (minutes! >= 60 || remainder >= 60) throw new Error('Minutes and seconds must be below 60.');
    seconds = hours! * 3600 + minutes! * 60 + remainder;
  } else {
    const unitSeconds: Record<string, number> = { d: 86400, h: 3600, m: 60, s: 1 };
    const pattern = /(\d+(?:\.\d+)?)\s*([dhms])/gi;
    const matches = [...term.matchAll(pattern)];
    if (!matches.length || term.replace(pattern, '').trim())
      throw new Error('Use H:MM[:SS], or d, h, m and s duration units.');
    for (const match of matches)
      seconds += Number(match[1]) * unitSeconds[match[2]!.toLowerCase()]!;
  }
  const milliseconds = seconds * 1000;
  if (
    !Number.isFinite(milliseconds) ||
    Math.abs(milliseconds - Math.round(milliseconds)) > 1e-5 ||
    milliseconds > 10_000 * DAY
  )
    throw new Error('Durations support up to 10,000 days and millisecond precision.');
  return sign * Math.round(milliseconds);
}

export function runMathTool(id: string, values: Record<string, string>): string | undefined {
  if (!ids.has(id)) return undefined;
  const number = (key: string, label = key) => readNumber(values[key] ?? '', label);
  if (id === 'duration-calculator') {
    const terms = (values.text ?? '').trim().split(/\s*\+\s*|\r?\n/);
    const total = terms.reduce((sum, term) => sum + durationMilliseconds(term), 0);
    if (Math.abs(total) > 10_000 * DAY) throw new Error('Total duration exceeds 10,000 days.');
    const absolute = Math.abs(total);
    const days = Math.floor(absolute / DAY);
    const hours = Math.floor((absolute % DAY) / 3_600_000);
    const minutes = Math.floor((absolute % 3_600_000) / 60_000);
    const seconds = (absolute % 60_000) / 1000;
    const time = `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}${seconds || (!days && !hours && !minutes) ? `${seconds}S` : ''}`;
    const iso = `${total < 0 ? '-' : ''}P${days ? `${days}D` : ''}${time ? `T${time}` : ''}`;
    return `Total seconds: ${total / 1000}\nISO 8601: ${iso}`;
  }
  if (id === 'working-days' || id === 'add-days') {
    const start = readCalendarDate(values.text ?? '');
    if (id === 'add-days') {
      const result = new Date(start.getTime() + whole(number('extra', 'Days')) * DAY);
      if (
        !Number.isFinite(result.getTime()) ||
        result.getUTCFullYear() < 1 ||
        result.getUTCFullYear() > 9999
      )
        throw new Error('The resulting date must have a year between 0001 and 9999.');
      return result.toISOString().slice(0, 10);
    }
    const end = readCalendarDate(values.extra ?? '');
    if (end < start) throw new Error('End date must be on or after start date.');
    const days = (end.getTime() - start.getTime()) / DAY + 1;
    const fullWeeks = Math.floor(days / 7);
    let count = fullWeeks * 5;
    for (let offset = 0; offset < days % 7; offset += 1) {
      const weekday = (start.getUTCDay() + offset) % 7;
      if (weekday !== 0 && weekday !== 6) count += 1;
    }
    const holidays = new Set(
      (values.holidays ?? '')
        .split(/[\r\n,]+/)
        .map((part) => part.trim())
        .filter(Boolean),
    );
    for (const holiday of holidays) {
      const day = readCalendarDate(holiday);
      if (day >= start && day <= end && day.getUTCDay() !== 0 && day.getUTCDay() !== 6) count -= 1;
    }
    return `${count} working days`;
  }
  if (id === 'weighted-average') {
    const numbers = list(values.text ?? '');
    const weights = list(values.extra ?? '');
    if (numbers.length !== weights.length || weights.some((weight) => weight < 0))
      throw new Error('Supply one nonnegative weight for every value.');
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (!total || !Number.isFinite(total))
      throw new Error('The weight total must be finite and greater than zero.');
    return display(
      numbers.reduce((sum, value, index) => sum + value * (weights[index]! / total), 0),
    );
  }
  if (id === 'unit-price') {
    const priceA = number('pricea', 'Pack A price');
    const priceB = number('priceb', 'Pack B price');
    const quantityA = number('quantitya', 'Pack A quantity');
    const quantityB = number('quantityb', 'Pack B quantity');
    if (priceA < 0 || priceB < 0 || quantityA <= 0 || quantityB <= 0)
      throw new Error('Prices must be nonnegative and quantities greater than zero.');
    const first = priceA / quantityA;
    const other = priceB / quantityB;
    return `Pack A: ${display(first)} per unit\nPack B: ${display(other)} per unit\nBetter value: ${first === other ? 'Equal' : first < other ? 'Pack A' : 'Pack B'}`;
  }
  if (id === 'fraction-calculator') {
    const [a, b] = fraction(values.text ?? '');
    const [c, d] = fraction(values.extra ?? '');
    let numerator: bigint;
    let denominator: bigint;
    switch (values.operation ?? '+') {
      case '+':
        numerator = a * d + c * b;
        denominator = b * d;
        break;
      case '-':
        numerator = a * d - c * b;
        denominator = b * d;
        break;
      case '*':
        numerator = a * c;
        denominator = b * d;
        break;
      case '/':
        if (c === 0n) throw new Error('Cannot divide by zero.');
        numerator = a * d;
        denominator = b * c;
        break;
      default:
        throw new Error('Choose +, -, * or /.');
    }
    if (denominator < 0n) {
      numerator = -numerator;
      denominator = -denominator;
    }
    const divisor = bigGcd(numerator, denominator);
    numerator /= divisor;
    denominator /= divisor;
    return denominator === 1n ? `${numerator}` : `${numerator}/${denominator}`;
  }
  const first = number('text', 'First value');
  if (id === 'prime-checker') {
    whole(first);
    if (first < 0 || first > 1_000_000_000)
      throw new Error('Use a whole number from 0 to 1,000,000,000.');
    const factors: number[] = [];
    let remaining = first;
    if (remaining > 1) {
      for (let divisor = 2; divisor * divisor <= remaining; divisor += 1) {
        while (remaining % divisor === 0) {
          factors.push(divisor);
          remaining /= divisor;
        }
      }
      if (remaining > 1) factors.push(remaining);
    }
    let next = first + 1;
    while (next <= first + 10_000 && !prime(next)) next += 1;
    if (!prime(next)) throw new Error('No next prime was found within 10,000 numbers.');
    return `Prime: ${prime(first) ? 'Yes' : 'No'}\nPrime factors: ${factors.length ? factors.join(' × ') : 'Not defined for 0 or 1'}\nNext prime: ${next}`;
  }
  if (id === 'factorial-calculator') {
    whole(first);
    if (first < 0 || first > 1000) throw new Error('Use a whole number from 0 to 1000.');
    let result = 1n;
    for (let value = 2n; value <= BigInt(first); value += 1n) result *= value;
    return `${result}`;
  }
  if (id === 'logarithm-calculator') {
    const base = (values.extra ?? '').trim().toLowerCase();
    const other = base === 'e' ? Math.E : number('extra', 'Base');
    if (first <= 0 || other <= 0 || other === 1)
      throw new Error('The value and base must be positive; base cannot be 1.');
    return display(Math.log(first) / Math.log(other));
  }
  const other = number('extra', 'Second value');
  if (id === 'gcd-lcm') {
    const a = BigInt(whole(first));
    const b = BigInt(whole(other));
    const divisor = bigGcd(a, b);
    const product = divisor ? (a / divisor) * b : 0n;
    return `GCD: ${divisor}\nLCM: ${product < 0n ? -product : product}`;
  }
  if (id === 'exponent-calculator') {
    const operation = values.operation ?? 'power';
    if (operation === 'power') {
      // Whole-number powers stay exact, because rounding 12^12 to 12 digits gives a wrong integer.
      const exact =
        Number.isSafeInteger(first) &&
        Number.isSafeInteger(other) &&
        other >= 0 &&
        other * Math.log10(Math.max(Math.abs(first), 2)) <= 300;
      return exact ? (BigInt(first) ** BigInt(other)).toString() : display(first ** other);
    }
    if (
      operation !== 'root' ||
      other === 0 ||
      (first < 0 && (!Number.isInteger(other) || Math.abs(other) % 2 !== 1))
    )
      throw new Error('Real roots of negative values require a nonzero odd integer degree.');
    return display(Math.sign(first) * Math.abs(first) ** (1 / other));
  }
  if (id === 'modulo-calculator') {
    whole(first);
    whole(other);
    if (other <= 0) throw new Error('The modulus must be a positive whole number.');
    const remainder = first % other;
    return `Modulo: ${remainder < 0 ? remainder + other : remainder}\nRemainder: ${remainder}\nTruncated quotient: ${Math.trunc(first / other)}`;
  }
  if (id === 'resolution-calculator') {
    if (whole(first) <= 0 || whole(other) <= 0)
      throw new Error('Pixel dimensions must be positive whole numbers.');
    const pixels = whole(first * other, 'Pixel count');
    const divisor = commonDivisor(first, other);
    const diagonal = values.diagonal?.trim() ? number('diagonal', 'Diagonal inches') : null;
    if (diagonal !== null && diagonal <= 0)
      throw new Error('Diagonal inches must be greater than zero.');
    return `Pixels: ${pixels}\nMegapixels: ${(pixels / 1_000_000).toFixed(2)}\nAspect ratio: ${first / divisor}:${other / divisor}\nPixel density: ${diagonal === null ? 'Enter a diagonal to calculate PPI' : `${(Math.hypot(first, other) / diagonal).toFixed(1)} PPI`}`;
  }
  const third = number('second', 'Third value');
  if (id === 'proportion-calculator') {
    if (whole(first) <= 0 || whole(other) <= 0 || whole(third) <= 0)
      throw new Error('Use positive whole numbers for a, b and c.');
    const divisor = commonDivisor(first, other);
    return `Simplified ratio: ${first / divisor}:${other / divisor}\nx = ${display(other * (third / first))}`;
  }
  if (
    [first, other, third].some(
      (coefficient) =>
        coefficient !== 0 && (Math.abs(coefficient) < 1e-150 || Math.abs(coefficient) > 1e150),
    )
  )
    throw new Error('Nonzero coefficient magnitudes must be from 1e-150 to 1e150.');
  if (first === 0) {
    if (other !== 0) return `Root: ${display(-third / other)}`;
    return third === 0 ? 'Infinitely many solutions' : 'No solution';
  }
  const discriminant = other ** 2 - 4 * first * third;
  if (!Number.isFinite(discriminant))
    throw new Error('The coefficients exceed the supported number range.');
  if (discriminant < 0) {
    const real = display(-other / (2 * first));
    const imaginary = display(Math.sqrt(-discriminant) / (2 * Math.abs(first)));
    return `Roots: ${real} + ${imaginary}i, ${real} - ${imaginary}i`;
  }
  if (discriminant === 0) return `Root: ${display(-other / (2 * first))}`;
  const q = -0.5 * (other + (other >= 0 ? 1 : -1) * Math.sqrt(discriminant));
  const roots = [q / first, third / q].sort((a, b) => a - b);
  return `Roots: ${roots.map(display).join(', ')}`;
}
