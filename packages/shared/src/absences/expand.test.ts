import { describe, expect, it } from 'vitest';
import { expandAbsenceRange } from './expand';

describe('expandAbsenceRange', () => {
  it('skips weekends and full holidays and marks 24/31 December as half days', () => {
    expect(expandAbsenceRange('2026-12-21', '2027-01-04')).toEqual([
      { date: '2026-12-21', halfDay: false },
      { date: '2026-12-22', halfDay: false },
      { date: '2026-12-23', halfDay: false },
      { date: '2026-12-24', halfDay: true },
      // 25.12. holiday, 26./27.12. weekend
      { date: '2026-12-28', halfDay: false },
      { date: '2026-12-29', halfDay: false },
      { date: '2026-12-30', halfDay: false },
      { date: '2026-12-31', halfDay: true },
      // 01.01. holiday, 02./03.01. weekend
      { date: '2027-01-04', halfDay: false },
    ]);
  });

  it('returns a single day and nothing for a weekend', () => {
    expect(expandAbsenceRange('2026-12-09', '2026-12-09')).toEqual([
      { date: '2026-12-09', halfDay: false },
    ]);
    expect(expandAbsenceRange('2026-12-12', '2026-12-13')).toEqual([]);
  });
});
