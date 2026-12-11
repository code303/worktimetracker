// Test fixtures; excluded from coverage and not exported by the package.

import type { Absence } from './schemas/absence';
import type { Entry } from './schemas/entry';
import type { TargetHours } from './schemas/targetHours';
import { berlinLocalToUtc } from './time/berlin';
import type { IsoDate } from './time/calendar';

let counter = 0;

/** A valid UUID v4 with a running number. */
export function uuid(n = ++counter): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
}

/** Instant from Berlin wall-clock time. */
export const at = berlinLocalToUtc;

export const T0 = '2026-12-01T00:00:00.000Z';

/** An entry from Berlin date and times; `to` null = running, or "+1 HH:mm" for the next day. */
export function entry(
  date: IsoDate,
  from: string,
  to: string | null,
  overrides: Partial<Entry> = {},
): Entry {
  let end: string | null = null;
  if (to !== null) {
    const next = to.startsWith('+1 ');
    const d = new Date(`${date}T12:00:00Z`);
    if (next) d.setUTCDate(d.getUTCDate() + 1);
    end = at(d.toISOString().slice(0, 10), next ? to.slice(3) : to);
  }
  return {
    id: uuid(),
    start: at(date, from),
    end,
    category: 'arbeit',
    title: 'Aufgabe',
    jiraId: null,
    updatedAt: T0,
    deletedAt: null,
    ...overrides,
  };
}

export function absence(date: IsoDate, overrides: Partial<Absence> = {}): Absence {
  return {
    id: uuid(),
    date,
    type: 'urlaub',
    halfDay: false,
    updatedAt: T0,
    deletedAt: null,
    ...overrides,
  };
}

export function target(validFrom: IsoDate, hours: number): TargetHours {
  return {
    id: uuid(),
    validFrom,
    weeklyTargetMinutes: hours * 60,
    updatedAt: T0,
    deletedAt: null,
  };
}
