// Display helpers for the app (German formats); calculation rules live in @wtt/shared.

import { formatHm, isIsoDate, isTime, type IsoDate } from '@wtt/shared';

const longDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const monthName = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatLongDate = (date: IsoDate) => longDate.format(new Date(`${date}T12:00:00Z`));
export const formatMonth = (date: IsoDate) => monthName.format(new Date(`${date}T12:00:00Z`));

/** Signed hours and minutes, e.g. +0:30 or −1:15. */
export function formatDiff(minutes: number): string {
  if (minutes === 0) return '0:00';
  return `${minutes > 0 ? '+' : '−'}${formatHm(Math.abs(minutes))}`;
}

/** Running time as h:mm:ss. */
export function formatElapsed(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** Accepts 8:00, 800 or 0800 and returns HH:mm, or null. */
export function normalizeTime(input: string): string | null {
  const text = input.trim();
  const match = /^(\d{1,2}):?(\d{2})$/.exec(text);
  if (!match) return null;
  const time = `${(match[1] as string).padStart(2, '0')}:${match[2] as string}`;
  return isTime(time) ? time : null;
}

/** Parses TT.MM.JJJJ into YYYY-MM-DD, or null. */
export function parseGermanDate(input: string): IsoDate | null {
  const match = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(input.trim());
  if (!match) return null;
  const date = `${match[3] as string}-${(match[2] as string).padStart(2, '0')}-${(match[1] as string).padStart(2, '0')}`;
  return isIsoDate(date) ? date : null;
}
