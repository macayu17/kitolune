import { describe, expect, it } from 'vitest';
import { formatClock, untilDate } from './clock-math';

describe('clock maths', () => {
  it('formats stopwatch and timer readings', () => {
    expect(formatClock(0, true)).toBe('00:00.00');
    expect(formatClock(61_234, true)).toBe('01:01.23');
    expect(formatClock(3_725_000, true)).toBe('1:02:05.00');
    expect(formatClock(1)).toBe('00:01'); // a timer rounds up so it never shows 00:00 early
    expect(formatClock(-50)).toBe('00:00');
  });
  it('splits the time until and since a date', () => {
    const now = Date.UTC(2026, 0, 1);
    expect(untilDate(now + 90_061_000, now)).toEqual({
      past: false,
      days: 1,
      hours: 1,
      minutes: 1,
      seconds: 1,
    });
    expect(untilDate(now - 59_999, now)).toEqual({
      past: true,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 59,
    });
  });
});
