import { describe, expect, it } from 'vitest';
import { easterSunday, holidayOn, saxonHolidays } from './saxony';

// Fixed reference list, checked against official calendars for Saxony.
const EXPECTED: Record<number, string[]> = {
  2025: [
    '01-01',
    '04-18',
    '04-21',
    '05-01',
    '05-29',
    '06-09',
    '10-03',
    '10-31',
    '11-19',
    '12-24',
    '12-25',
    '12-26',
    '12-31',
  ],
  2026: [
    '01-01',
    '04-03',
    '04-06',
    '05-01',
    '05-14',
    '05-25',
    '10-03',
    '10-31',
    '11-18',
    '12-24',
    '12-25',
    '12-26',
    '12-31',
  ],
  2027: [
    '01-01',
    '03-26',
    '03-29',
    '05-01',
    '05-06',
    '05-17',
    '10-03',
    '10-31',
    '11-17',
    '12-24',
    '12-25',
    '12-26',
    '12-31',
  ],
  2028: [
    '01-01',
    '04-14',
    '04-17',
    '05-01',
    '05-25',
    '06-05',
    '10-03',
    '10-31',
    '11-22',
    '12-24',
    '12-25',
    '12-26',
    '12-31',
  ],
  2029: [
    '01-01',
    '03-30',
    '04-02',
    '05-01',
    '05-10',
    '05-21',
    '10-03',
    '10-31',
    '11-21',
    '12-24',
    '12-25',
    '12-26',
    '12-31',
  ],
  2030: [
    '01-01',
    '04-19',
    '04-22',
    '05-01',
    '05-30',
    '06-10',
    '10-03',
    '10-31',
    '11-20',
    '12-24',
    '12-25',
    '12-26',
    '12-31',
  ],
};

describe('Saxon holidays', () => {
  it.each(Object.entries(EXPECTED))('match the reference list for %s', (year, dates) => {
    expect(saxonHolidays(Number(year)).map((h) => h.date)).toEqual(
      dates.map((d) => `${year}-${d}`),
    );
  });

  it('computes Easter Sunday', () => {
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
    expect(easterSunday(2038)).toBe('2038-04-25'); // latest possible date
  });

  it('marks 24 and 31 December as half days', () => {
    const half = saxonHolidays(2026).filter((h) => h.kind === 'half');
    expect(half.map((h) => [h.date, h.name])).toEqual([
      ['2026-12-24', 'Heiligabend'],
      ['2026-12-31', 'Silvester'],
    ]);
  });

  it('finds the holiday on a date', () => {
    expect(holidayOn('2026-11-18')).toEqual({
      date: '2026-11-18',
      name: 'Buß- und Bettag',
      kind: 'full',
    });
    expect(holidayOn('2026-11-18')?.name).toBe('Buß- und Bettag'); // cached
    expect(holidayOn('2026-12-09')).toBeUndefined();
    expect(holidayOn('2026-06-04')).toBeUndefined(); // Corpus Christi is not a holiday in Saxony
  });
});
