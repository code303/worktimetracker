// Calendar arithmetic on plain dates ("YYYY-MM-DD"), independent of any time zone.

/** A calendar date in the form YYYY-MM-DD. */
export type IsoDate = string;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** Returns true if the string is a real calendar date in the form YYYY-MM-DD. */
export function isIsoDate(value: string): boolean {
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toUtcMs(date: IsoDate): number {
  if (!isIsoDate(date)) throw new RangeError(`Invalid date: ${date}`);
  return Date.parse(`${date}T00:00:00Z`);
}

function fromUtcMs(ms: number): IsoDate {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Builds a date from year, month (1-12) and day. */
export function makeDate(year: number, month: number, day: number): IsoDate {
  return fromUtcMs(Date.UTC(year, month - 1, day));
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromUtcMs(toUtcMs(date) + days * DAY_MS);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function weekday(date: IsoDate): number {
  const day = new Date(toUtcMs(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function isWeekend(date: IsoDate): boolean {
  return weekday(date) >= 6;
}

export function isMonday(date: IsoDate): boolean {
  return weekday(date) === 1;
}

/** Number of days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtcMs(to) - toUtcMs(from)) / DAY_MS);
}

/** All dates from `from` to `to`, both inclusive; empty if `to` is before `from`. */
export function eachDay(from: IsoDate, to: IsoDate): IsoDate[] {
  const days: IsoDate[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) days.push(date);
  return days;
}

export interface DateRange {
  from: IsoDate;
  to: IsoDate;
}

/** The week (Monday to Sunday) containing the date. */
export function weekRange(date: IsoDate): DateRange {
  const from = addDays(date, 1 - weekday(date));
  return { from, to: addDays(from, 6) };
}

/** The calendar month containing the date. */
export function monthRange(date: IsoDate): DateRange {
  const ms = toUtcMs(date);
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  return { from: makeDate(year, month, 1), to: makeDate(year, month + 1, 0) };
}

/** The month before the one containing the date, as YYYY-MM (default for the export). */
export function previousMonth(date: IsoDate): string {
  return monthRange(addDays(monthRange(date).from, -1)).from.slice(0, 7);
}
