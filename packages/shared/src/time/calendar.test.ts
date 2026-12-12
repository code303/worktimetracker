import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  eachDay,
  isIsoDate,
  isMonday,
  isWeekend,
  makeDate,
  monthRange,
  previousMonth,
  weekRange,
  weekday,
} from './calendar';

describe('calendar', () => {
  it('validates dates', () => {
    expect(isIsoDate('2026-12-09')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-13-01')).toBe(false);
    expect(isIsoDate('2026-1-01')).toBe(false);
    expect(isIsoDate('09.12.2026')).toBe(false);
  });

  it('adds days across month, year and leap day', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30'); // across clock change
    expect(makeDate(2026, 12, 32)).toBe('2027-01-01');
  });

  it('rejects invalid dates', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
  });

  it('knows weekdays', () => {
    expect(weekday('2026-12-07')).toBe(1);
    expect(weekday('2026-12-13')).toBe(7);
    expect(isWeekend('2026-12-12')).toBe(true);
    expect(isWeekend('2026-12-11')).toBe(false);
    expect(isMonday('2026-12-07')).toBe(true);
    expect(isMonday('2026-12-08')).toBe(false);
  });

  it('counts and lists days', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(daysBetween('2026-12-31', '2026-12-01')).toBe(-30);
    expect(eachDay('2026-12-30', '2027-01-02')).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
    ]);
    expect(eachDay('2026-12-02', '2026-12-01')).toEqual([]);
  });

  it('builds week and month ranges', () => {
    expect(weekRange('2026-12-09')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(weekRange('2026-12-13')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(weekRange('2026-12-07')).toEqual({ from: '2026-12-07', to: '2026-12-13' });
    expect(monthRange('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(monthRange('2026-12-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('finds the previous month', () => {
    expect(previousMonth('2026-12-09')).toBe('2026-11');
    expect(previousMonth('2027-01-31')).toBe('2026-12');
    expect(previousMonth('2026-03-31')).toBe('2026-02');
  });
});
