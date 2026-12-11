import { describe, expect, it } from 'vitest';
import { target } from '../test-utils';
import { dailyTarget, weeklyTargetOn } from './target';

describe('target hours', () => {
  it('defaults to 40 hours without history', () => {
    expect(weeklyTargetOn('2026-12-09', [])).toBe(2400);
    expect(dailyTarget('2026-12-09', [])).toBe(480);
  });

  it('has no target at weekends', () => {
    expect(dailyTarget('2026-12-12', [])).toBe(0);
    expect(dailyTarget('2026-12-13', [])).toBe(0);
  });

  it('uses the latest value valid on the day, never retroactively', () => {
    const history = [target('2026-12-14', 30), target('2026-01-05', 40), target('2027-01-04', 20)];
    expect(dailyTarget('2026-12-11', history)).toBe(480);
    expect(dailyTarget('2026-12-14', history)).toBe(360);
    expect(dailyTarget('2026-12-31', history)).toBe(360);
    expect(dailyTarget('2027-01-04', history)).toBe(240);
  });

  it('falls back to the default before the first value', () => {
    expect(weeklyTargetOn('2025-12-29', [target('2026-01-05', 30)])).toBe(2400);
  });

  it('ignores deleted values', () => {
    const deleted = { ...target('2026-12-07', 20), deletedAt: '2026-12-08T10:00:00.000Z' };
    expect(weeklyTargetOn('2026-12-09', [target('2026-01-05', 30), deleted])).toBe(1800);
  });

  it('divides part-time targets into whole minutes', () => {
    expect(dailyTarget('2026-12-09', [target('2026-01-05', 38.5)])).toBe(462);
  });
});
