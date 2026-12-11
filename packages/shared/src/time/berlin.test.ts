import { describe, expect, it } from 'vitest';
import {
  TIME_ZONE,
  berlinLocalToUtc,
  formatBerlinDateTime,
  formatDate,
  isTime,
  toBerlinDate,
  toBerlinTime,
  truncateToMinute,
} from './berlin';

describe('berlin time', () => {
  it('uses Europe/Berlin', () => {
    expect(TIME_ZONE).toBe('Europe/Berlin');
  });

  it('runs the tests in a time zone other than Berlin', () => {
    expect(new Date('2026-12-09T12:00:00Z').getTimezoneOffset()).toBe(300);
  });

  it('converts winter and summer time to UTC', () => {
    expect(berlinLocalToUtc('2026-12-09', '08:00')).toBe('2026-12-09T07:00:00.000Z');
    expect(berlinLocalToUtc('2026-07-01', '08:00')).toBe('2026-07-01T06:00:00.000Z');
    expect(berlinLocalToUtc('2026-12-10', '00:30')).toBe('2026-12-09T23:30:00.000Z');
  });

  it('moves a non-existent time forward in spring', () => {
    // 29.03.2026: clocks jump from 02:00 to 03:00
    expect(berlinLocalToUtc('2026-03-29', '01:59')).toBe('2026-03-29T00:59:00.000Z');
    expect(berlinLocalToUtc('2026-03-29', '02:30')).toBe('2026-03-29T01:30:00.000Z');
    expect(berlinLocalToUtc('2026-03-29', '03:00')).toBe('2026-03-29T01:00:00.000Z');
  });

  it('takes the first occurrence of a doubled time in autumn', () => {
    // 25.10.2026: clocks go back from 03:00 to 02:00
    expect(berlinLocalToUtc('2026-10-25', '02:30')).toBe('2026-10-25T00:30:00.000Z');
    expect(berlinLocalToUtc('2026-10-25', '03:00')).toBe('2026-10-25T02:00:00.000Z');
  });

  it('rejects invalid local times', () => {
    expect(() => berlinLocalToUtc('2026-12-09', '24:00')).toThrow(RangeError);
    expect(() => berlinLocalToUtc('2026-12-32', '08:00')).toThrow(RangeError);
    expect(isTime('19:00')).toBe(true);
    expect(isTime('7:00')).toBe(false);
  });

  it('gives the Berlin date and time of an instant', () => {
    expect(toBerlinDate('2026-12-09T23:30:00.000Z')).toBe('2026-12-10');
    expect(toBerlinDate('2026-06-30T22:00:00.000Z')).toBe('2026-07-01');
    expect(toBerlinDate(new Date('2026-06-30T21:59:00.000Z'))).toBe('2026-06-30');
    expect(toBerlinTime('2026-12-09T23:30:00.000Z')).toBe('00:30');
    expect(() => toBerlinDate('gestern')).toThrow(RangeError);
  });

  it('truncates to the minute', () => {
    expect(truncateToMinute('2026-12-09T07:00:59.999Z')).toBe('2026-12-09T07:00:00.000Z');
    expect(truncateToMinute(new Date('2026-12-09T07:01:00.000Z'))).toBe('2026-12-09T07:01:00.000Z');
  });

  it('formats dates for display and CSV', () => {
    expect(formatDate('2026-12-09')).toBe('09.12.2026');
    expect(() => formatDate('2026-12-99')).toThrow(RangeError);
    expect(formatBerlinDateTime('2026-12-09T07:00:00.000Z')).toBe('09.12.2026 08:00');
    expect(formatBerlinDateTime('2026-12-31T23:05:00.000Z')).toBe('01.01.2027 00:05');
  });
});
