// Statutory public holidays in Saxony, plus Christmas Eve and New Year's Eve as half days.

import { addDays, makeDate, weekday, type IsoDate } from '../time/calendar';

export interface Holiday {
  date: IsoDate;
  name: string;
  /** "half" applies to 24 and 31 December: half of the daily target is credited. */
  kind: 'full' | 'half';
}

/** Easter Sunday in the Gregorian calendar (anonymous Gregorian algorithm). */
export function easterSunday(year: number): IsoDate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeDate(year, month, day);
}

/** Day of Repentance and Prayer: the Wednesday before 23 November. */
function repentanceDay(year: number): IsoDate {
  const nov22 = makeDate(year, 11, 22);
  return addDays(nov22, -((weekday(nov22) - 3 + 7) % 7));
}

/** All holidays of a year in Saxony, sorted by date. */
export function saxonHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  const full = (date: IsoDate, name: string): Holiday => ({ date, name, kind: 'full' });
  const half = (date: IsoDate, name: string): Holiday => ({ date, name, kind: 'half' });
  return [
    full(makeDate(year, 1, 1), 'Neujahr'),
    full(addDays(easter, -2), 'Karfreitag'),
    full(addDays(easter, 1), 'Ostermontag'),
    full(makeDate(year, 5, 1), 'Tag der Arbeit'),
    full(addDays(easter, 39), 'Christi Himmelfahrt'),
    full(addDays(easter, 50), 'Pfingstmontag'),
    full(makeDate(year, 10, 3), 'Tag der Deutschen Einheit'),
    full(makeDate(year, 10, 31), 'Reformationstag'),
    full(repentanceDay(year), 'Buß- und Bettag'),
    half(makeDate(year, 12, 24), 'Heiligabend'),
    full(makeDate(year, 12, 25), '1. Weihnachtsfeiertag'),
    full(makeDate(year, 12, 26), '2. Weihnachtsfeiertag'),
    half(makeDate(year, 12, 31), 'Silvester'),
  ].sort((x, y) => x.date.localeCompare(y.date));
}

const cache = new Map<number, Map<IsoDate, Holiday>>();

/** The holiday on a date, if any (regardless of weekday). */
export function holidayOn(date: IsoDate): Holiday | undefined {
  const year = Number(date.slice(0, 4));
  let byDate = cache.get(year);
  if (!byDate) {
    byDate = new Map(saxonHolidays(year).map((h) => [h.date, h]));
    cache.set(year, byDate);
  }
  return byDate.get(date);
}
