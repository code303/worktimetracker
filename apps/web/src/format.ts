// Display helpers for German UI texts.

import { formatHm, type IsoDate } from '@wtt/shared';

const longDate = new Intl.DateTimeFormat('de-DE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const shortWeekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' });
const monthName = new Intl.DateTimeFormat('de-DE', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const asUtc = (date: IsoDate): Date => new Date(`${date}T00:00:00Z`);

/** "Mittwoch, 9. Dezember 2026" */
export const formatLongDate = (date: IsoDate): string => longDate.format(asUtc(date));
/** "Mi" */
export const formatWeekday = (date: IsoDate): string =>
  shortWeekday.format(asUtc(date)).replace('.', '');
/** "Dezember 2026" */
export const formatMonth = (date: IsoDate): string => monthName.format(asUtc(date));

/** h:mm with an explicit sign for differences: "+1:30", "-0:45", "0:00". */
export function formatDiff(minutes: number): string {
  return minutes > 0 ? `+${formatHm(minutes)}` : formatHm(minutes);
}

/** Elapsed time as h:mm:ss. */
export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
