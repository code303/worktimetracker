import { addDays, berlinLocalToUtc, type IsoDate } from '@wtt/shared';

/** Canonical ISO form, so that stored instants compare correctly as text. */
export function normalizeInstant(value: string): string {
  return new Date(value).toISOString();
}

/** UTC bounds [start, end) of the Berlin days from `from` to `to` (inclusive). */
export function utcBounds(from: IsoDate, to: IsoDate): { start: string; end: string } {
  return { start: berlinLocalToUtc(from, '00:00'), end: berlinLocalToUtc(addDays(to, 1), '00:00') };
}
