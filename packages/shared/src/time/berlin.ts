// Conversion between UTC instants and Europe/Berlin wall-clock time, using only Intl.

import { addDays, isIsoDate, type IsoDate } from './calendar';

/** Time zone in which all times are calculated and displayed. */
export const TIME_ZONE = 'Europe/Berlin';

/** A point in time as an ISO 8601 string in UTC, e.g. 2026-12-09T07:00:00.000Z. */
export type Instant = string;

const MINUTE_MS = 60_000;

const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function toMs(instant: Instant | Date): number {
  const ms = instant instanceof Date ? instant.getTime() : Date.parse(instant);
  if (Number.isNaN(ms)) throw new RangeError(`Invalid instant: ${String(instant)}`);
  return ms;
}

function wallClock(ms: number): WallClock {
  const parts: Partial<Record<Intl.DateTimeFormatPartTypes, string>> = {};
  for (const part of formatter.formatToParts(ms)) parts[part.type] = part.value;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

/** Offset of Berlin time from UTC in minutes at the given moment (60 or 120). */
function offsetMinutes(ms: number): number {
  const w = wallClock(ms);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
  return Math.round((asUtc - Math.floor(ms / MINUTE_MS) * MINUTE_MS) / MINUTE_MS);
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** Cuts seconds and milliseconds off; all stored times are precise to the minute. */
export function truncateToMinute(instant: Instant | Date): Instant {
  const ms = toMs(instant);
  return new Date(Math.floor(ms / MINUTE_MS) * MINUTE_MS).toISOString();
}

/** The Berlin calendar date of an instant. */
export function toBerlinDate(instant: Instant | Date): IsoDate {
  const w = wallClock(toMs(instant));
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** The Berlin wall-clock time of an instant as HH:mm. */
export function toBerlinTime(instant: Instant | Date): string {
  const w = wallClock(toMs(instant));
  return `${pad(w.hour)}:${pad(w.minute)}`;
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/** Returns true for a wall-clock time in the form HH:mm. */
export function isTime(value: string): boolean {
  return TIME.test(value);
}

/**
 * Converts a Berlin date and wall-clock time (HH:mm) to a UTC instant.
 * A time that occurs twice (autumn clock change) resolves to the first occurrence;
 * a time that does not exist (spring clock change) is moved forward by the gap.
 */
export function berlinLocalToUtc(date: IsoDate, time: string): Instant {
  const match = TIME.exec(time);
  if (!isIsoDate(date) || !match) throw new RangeError(`Invalid local time: ${date} ${time}`);
  const local = Date.parse(`${date}T${time}:00Z`);
  const offsetBefore = offsetMinutes(Date.parse(`${addDays(date, -1)}T12:00:00Z`));
  const offsetAfter = offsetMinutes(Date.parse(`${addDays(date, 1)}T12:00:00Z`));
  const candidates = [offsetBefore, offsetAfter]
    .map((offset) => local - offset * MINUTE_MS)
    .filter((ms) => toBerlinDate(new Date(ms)) === date && toBerlinTime(new Date(ms)) === time)
    .sort((a, b) => a - b);
  const ms = candidates[0] ?? local - offsetBefore * MINUTE_MS;
  return new Date(ms).toISOString();
}

/** Formats a date as dd.MM.yyyy. */
export function formatDate(date: IsoDate): string {
  if (!isIsoDate(date)) throw new RangeError(`Invalid date: ${date}`);
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

/** Formats an instant in Berlin time as dd.MM.yyyy HH:mm, e.g. 09.12.2026 08:00. */
export function formatBerlinDateTime(instant: Instant | Date): string {
  return `${formatDate(toBerlinDate(instant))} ${toBerlinTime(instant)}`;
}
