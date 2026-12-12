import { describe, expect, it } from 'vitest';
import {
  formatDiff,
  formatElapsed,
  formatLongDate,
  formatMonth,
  normalizeTime,
  parseGermanDate,
} from './format';

describe('format', () => {
  it('formats dates, differences and elapsed time', () => {
    expect(formatLongDate('2026-12-09')).toBe('Mittwoch, 9. Dezember 2026');
    expect(formatMonth('2026-12-09')).toBe('Dezember 2026');
    expect(formatDiff(30)).toBe('+0:30');
    expect(formatDiff(-75)).toBe('−1:15');
    expect(formatDiff(0)).toBe('0:00');
    expect(formatElapsed(3_723_000)).toBe('1:02:03');
    expect(formatElapsed(-5)).toBe('0:00:00');
  });

  it('parses times and dates typed by hand', () => {
    expect(normalizeTime('8:00')).toBe('08:00');
    expect(normalizeTime('800')).toBe('08:00');
    expect(normalizeTime(' 1630 ')).toBe('16:30');
    expect(normalizeTime('24:00')).toBeNull();
    expect(normalizeTime('8')).toBeNull();
    expect(parseGermanDate('9.12.2026')).toBe('2026-12-09');
    expect(parseGermanDate('31.02.2026')).toBeNull();
    expect(parseGermanDate('2026-12-09')).toBeNull();
  });
});
