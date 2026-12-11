import { describe, expect, it } from 'vitest';
import { absence, entry, target } from '../test-utils';
import type { CalcInput } from './day';
import { categoryTotals, rangeSummary } from './report';

const NOW = '2026-12-31T23:00:00.000Z';

function input(partial: Partial<CalcInput>): CalcInput {
  return { entries: [], absences: [], targetHistory: [], now: NOW, ...partial };
}

describe('rangeSummary', () => {
  it('sums a week with a holiday', () => {
    // Week of Buß- und Bettag (Wednesday, 18.11.2026)
    const entries = ['2026-11-16', '2026-11-17', '2026-11-19', '2026-11-20'].map((d) =>
      entry(d, '08:00', '16:00'),
    );
    const week = rangeSummary('2026-11-16', '2026-11-22', input({ entries }));
    expect(week).toMatchObject({
      target: 2400,
      worked: 1920,
      holidayCredit: 480,
      absenceCredit: 0,
      actual: 2400,
      diff: 0,
    });
    expect(week.days).toHaveLength(7);
  });

  it('applies a target change from Monday on', () => {
    const targetHistory = [target('2026-01-05', 40), target('2026-12-14', 30)];
    const twoWeeks = rangeSummary('2026-12-07', '2026-12-20', input({ targetHistory }));
    expect(twoWeeks.target).toBe(5 * 480 + 5 * 360);
  });

  it('sums credits and differences', () => {
    const month = rangeSummary(
      '2026-12-01',
      '2026-12-31',
      input({
        absences: [absence('2026-12-28'), absence('2026-12-29'), absence('2026-12-30')],
        entries: [entry('2026-12-01', '08:00', '17:00')],
      }),
    );
    // 23 working days; 25.12. full, 24.12. and 31.12. half holidays
    expect(month.target).toBe(23 * 480);
    expect(month.holidayCredit).toBe(480 + 240 + 240);
    expect(month.absenceCredit).toBe(3 * 480);
    expect(month.worked).toBe(540);
    expect(month.diff).toBe(month.actual - month.target);
  });

  it('includes today and running entries', () => {
    const entries = [entry('2026-12-09', '08:00', null)];
    const day = rangeSummary(
      '2026-12-09',
      '2026-12-09',
      input({ entries, now: '2026-12-09T09:00:00.000Z' }),
    );
    expect(day.worked).toBe(120);
  });
});

describe('categoryTotals', () => {
  it('sums minutes per category including breaks', () => {
    const entries = [
      entry('2026-12-09', '08:00', '09:00', { category: 'organisation' }),
      entry('2026-12-09', '09:00', '12:00', { category: 'arbeit' }),
      entry('2026-12-09', '12:00', '12:30', { category: 'pause' }),
      entry('2026-12-10', '08:00', '09:00', { category: 'meeting' }),
      entry('2026-12-11', '08:00', '09:00', { category: 'meeting' }),
      entry('2026-12-09', '13:00', '14:00', { category: 'arbeit', deletedAt: NOW }),
    ];
    expect(categoryTotals('2026-12-09', '2026-12-10', entries, NOW)).toEqual({
      organisation: 60,
      arbeit: 180,
      meeting: 60,
      pause: 30,
    });
  });
});
