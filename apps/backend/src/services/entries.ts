// Entries: queries, saving with the overlap rules (ADR-0015, ADR-0021).

import { randomUUID } from 'node:crypto';
import { and, desc, eq, gt, gte, isNull, lt, or } from 'drizzle-orm';
import {
  entrySchema,
  findOverlaps,
  makeRoomFor,
  type Adjustment,
  type Category,
  type Entry,
  type IsoDate,
} from '@wtt/shared';
import type { Db, Executor } from '../db/client';
import { nextRev } from '../db/rev';
import { entries } from '../db/schema';
import { HttpError } from '../errors';
import { normalizeInstant, utcBounds } from './time';

export type EntryRow = typeof entries.$inferSelect;

export function toEntry(row: EntryRow): Entry {
  const { serverRev, ...entry } = row;
  return entry;
}

export function normalizeEntry(entry: Entry): Entry {
  return {
    ...entry,
    start: normalizeInstant(entry.start),
    end: entry.end === null ? null : normalizeInstant(entry.end),
    updatedAt: normalizeInstant(entry.updatedAt),
    deletedAt: entry.deletedAt === null ? null : normalizeInstant(entry.deletedAt),
  };
}

/** Inserts or replaces an entry with a new server revision. */
export function saveEntry(tx: Executor, entry: Entry): void {
  const row = { ...normalizeEntry(entry), serverRev: nextRev(tx) };
  tx.insert(entries).values(row).onConflictDoUpdate({ target: entries.id, set: row }).run();
}

export function getEntry(tx: Executor, id: string): Entry | undefined {
  const row = tx.select().from(entries).where(eq(entries.id, id)).get();
  return row && toEntry(row);
}

export function activeEntries(tx: Executor): Entry[] {
  return tx.select().from(entries).where(isNull(entries.deletedAt)).all().map(toEntry);
}

/** Active entries whose Berlin start date lies in the range, ordered by start. */
export function listEntries(db: Db, from: IsoDate, to: IsoDate): Entry[] {
  const { start, end } = utcBounds(from, to);
  return db
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), gte(entries.start, start), lt(entries.start, end)))
    .orderBy(entries.start)
    .all()
    .map(toEntry);
}

/** Active entries that may overlap the time span [start, end). */
function candidatesAround(tx: Executor, entry: Entry): Entry[] {
  const start = normalizeInstant(entry.start);
  return tx
    .select()
    .from(entries)
    .where(
      and(
        isNull(entries.deletedAt),
        or(isNull(entries.end), gt(entries.end, start)),
        entry.end === null ? undefined : lt(entries.start, normalizeInstant(entry.end)),
      ),
    )
    .all()
    .map(toEntry);
}

export function recentEntries(db: Db, category: Category, limit = 200): Entry[] {
  return db
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), eq(entries.category, category)))
    .orderBy(desc(entries.start))
    .limit(limit)
    .all()
    .map(toEntry);
}

export interface SaveResult {
  entry: Entry;
  /** All entries written, including the saved one and adjusted neighbours. */
  changed: Entry[];
  adjustments: Adjustment[];
}

/**
 * Saves a new or edited entry. Overlapping entries cause a 409 with a proposal (UC-04/05) unless
 * `resolve` is set or `autoResolve` accepts the conflicts; then they give way (makeRoomFor).
 */
export function saveWithOverlapCheck(
  db: Db,
  candidate: Entry,
  options: { now: Date; resolve: boolean; autoResolve?: (conflicts: Entry[]) => boolean },
): SaveResult {
  const checked = entrySchema.safeParse(candidate);
  if (!checked.success) {
    throw new HttpError(400, 'invalid_input', 'Ungültige Eingabe', {
      issues: checked.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }
  const entry = normalizeEntry(checked.data);
  const now = options.now.toISOString();
  return db.transaction((tx) => {
    const nearby = candidatesAround(tx, entry);
    const conflicts = findOverlaps(entry, nearby);
    const room = makeRoomFor(entry, nearby, { now, newId: randomUUID });
    if (conflicts.length > 0 && !options.resolve && !options.autoResolve?.(conflicts)) {
      throw new HttpError(409, 'overlap', 'Der Eintrag überschneidet sich mit anderen Einträgen', {
        conflicts,
        proposal: { changed: room.changed, adjustments: room.adjustments },
      });
    }
    for (const e of room.changed) saveEntry(tx, e);
    return { entry, changed: room.changed, adjustments: room.adjustments };
  });
}

export function runningEntry(tx: Executor): Entry | undefined {
  const row = tx
    .select()
    .from(entries)
    .where(and(isNull(entries.deletedAt), isNull(entries.end)))
    .orderBy(desc(entries.start))
    .get();
  return row && toEntry(row);
}
