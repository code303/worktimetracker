// Absences, target hours and settings: queries and saving with server revisions.

import { and, eq, gte, isNull, lte } from 'drizzle-orm';
import {
  DEFAULT_REMINDER_AFTER_MINUTES,
  DEFAULT_REMINDER_AT_TIME,
  type Absence,
  type IsoDate,
  type Settings,
  type TargetHours,
} from '@wtt/shared';
import type { Executor } from '../db/client';
import { nextRev } from '../db/rev';
import { absences, settings, targetHours } from '../db/schema';
import { normalizeInstant } from './time';

const normalizeSync = <T extends { updatedAt: string; deletedAt: string | null }>(row: T): T => ({
  ...row,
  updatedAt: normalizeInstant(row.updatedAt),
  deletedAt: row.deletedAt === null ? null : normalizeInstant(row.deletedAt),
});

function strip<T extends { serverRev: number }>(row: T): Omit<T, 'serverRev'> {
  const { serverRev, ...rest } = row;
  return rest;
}

// --- Absences ---

export function saveAbsence(tx: Executor, absence: Absence): void {
  const row = { ...normalizeSync(absence), serverRev: nextRev(tx) };
  tx.insert(absences).values(row).onConflictDoUpdate({ target: absences.id, set: row }).run();
}

export function getAbsence(tx: Executor, id: string): Absence | undefined {
  const row = tx.select().from(absences).where(eq(absences.id, id)).get();
  return row && strip(row);
}

export function listAbsences(tx: Executor, from: IsoDate, to: IsoDate): Absence[] {
  return tx
    .select()
    .from(absences)
    .where(and(isNull(absences.deletedAt), gte(absences.date, from), lte(absences.date, to)))
    .orderBy(absences.date)
    .all()
    .map(strip);
}

/** Marks a day; an existing absence on that day is replaced (one per day). */
export function replaceAbsenceOnDay(tx: Executor, absence: Absence, now: string): void {
  for (const other of listAbsences(tx, absence.date, absence.date)) {
    if (other.id !== absence.id) saveAbsence(tx, { ...other, deletedAt: now, updatedAt: now });
  }
  saveAbsence(tx, absence);
}

// --- Target hours ---

export function saveTargetHours(tx: Executor, value: TargetHours): void {
  const row = { ...normalizeSync(value), serverRev: nextRev(tx) };
  tx.insert(targetHours).values(row).onConflictDoUpdate({ target: targetHours.id, set: row }).run();
}

export function getTargetHours(tx: Executor, id: string): TargetHours | undefined {
  const row = tx.select().from(targetHours).where(eq(targetHours.id, id)).get();
  return row && strip(row);
}

export function listTargetHours(tx: Executor): TargetHours[] {
  return tx
    .select()
    .from(targetHours)
    .where(isNull(targetHours.deletedAt))
    .orderBy(targetHours.validFrom)
    .all()
    .map(strip);
}

// --- Settings ---

export function getSettings(tx: Executor): Settings | undefined {
  const row = tx.select().from(settings).get();
  if (!row) return undefined;
  const { id, serverRev, ...rest } = row;
  return rest;
}

export function saveSettings(tx: Executor, value: Settings): void {
  const row = {
    ...value,
    updatedAt: normalizeInstant(value.updatedAt),
    id: 1,
    serverRev: nextRev(tx),
  };
  tx.insert(settings).values(row).onConflictDoUpdate({ target: settings.id, set: row }).run();
}

/** Creates the settings record with defaults on first start; the time account starts today. */
export function ensureSettings(tx: Executor, today: IsoDate, now: string): Settings {
  const existing = getSettings(tx);
  if (existing) return existing;
  const defaults: Settings = {
    balanceStartDate: today,
    balanceStartMinutes: 0,
    reminderAfterMinutes: DEFAULT_REMINDER_AFTER_MINUTES,
    reminderAtTime: DEFAULT_REMINDER_AT_TIME,
    updatedAt: now,
  };
  saveSettings(tx, defaults);
  return defaults;
}
