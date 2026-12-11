// Entries never overlap (ADR-0015). Detection for saving, and resolution by trimming and splitting.

import type { Entry } from '../schemas/entry';
import type { Instant } from '../time/berlin';

export type OverlapEntry = Pick<Entry, 'id' | 'start' | 'end' | 'updatedAt' | 'deletedAt'>;

export type AdjustmentKind = 'stopped' | 'trimmed' | 'split' | 'removed';

export interface Adjustment {
  /** The entry that was changed. */
  id: string;
  kind: AdjustmentKind;
  /** For "split": the id of the newly created rear part. */
  splitId?: string;
}

export interface ResolveOptions {
  /** Timestamp for `updatedAt` / `deletedAt` of changed entries. */
  now: Instant;
  /** Creates ids for the rear parts of split entries (UUID). */
  newId: () => string;
}

export interface ResolveResult<T extends OverlapEntry> {
  /** All entries after resolution, including deleted ones and new rear parts. */
  entries: T[];
  /** Only the entries that were changed or created; these must be saved. */
  changed: T[];
  adjustments: Adjustment[];
}

const startMs = (e: OverlapEntry): number => Date.parse(e.start);
const endMs = (e: OverlapEntry): number => (e.end === null ? Infinity : Date.parse(e.end));

/** True if both entries share some time; touching at a boundary is not an overlap. */
export function overlaps(a: OverlapEntry, b: OverlapEntry): boolean {
  return startMs(a) < endMs(b) && startMs(b) < endMs(a);
}

/** Active entries that overlap the candidate (the candidate itself is ignored by id). */
export function findOverlaps<T extends OverlapEntry>(
  candidate: OverlapEntry,
  entries: readonly T[],
): T[] {
  return entries.filter(
    (e) => e.deletedAt === null && e.id !== candidate.id && overlaps(candidate, e),
  );
}

class Resolver<T extends OverlapEntry> {
  private readonly byId = new Map<string, T>();
  private readonly changedIds = new Set<string>();
  readonly adjustments: Adjustment[] = [];

  constructor(
    entries: readonly T[],
    private readonly options: ResolveOptions,
  ) {
    for (const e of entries) this.byId.set(e.id, { ...e });
  }

  active(): T[] {
    return [...this.byId.values()].filter((e) => e.deletedAt === null);
  }

  private put(entry: T): void {
    this.byId.set(entry.id, entry);
    this.changedIds.add(entry.id);
  }

  /** Removes the winner's time span from the loser: trims, splits or deletes the loser. */
  carve(loser: T, winner: OverlapEntry): void {
    const { now } = this.options;
    const hasFront = startMs(loser) < startMs(winner);
    const hasRear = endMs(loser) > endMs(winner);
    if (hasFront && hasRear) {
      const splitId = this.options.newId();
      this.put({ ...loser, end: winner.start, updatedAt: now });
      this.put({ ...loser, id: splitId, start: winner.end as Instant, updatedAt: now });
      this.adjustments.push({ id: loser.id, kind: 'split', splitId });
    } else if (hasFront) {
      this.put({ ...loser, end: winner.start, updatedAt: now });
      this.adjustments.push({ id: loser.id, kind: loser.end === null ? 'stopped' : 'trimmed' });
    } else if (hasRear) {
      this.put({ ...loser, start: winner.end as Instant, updatedAt: now });
      this.adjustments.push({ id: loser.id, kind: 'trimmed' });
    } else {
      this.put({ ...loser, deletedAt: now, updatedAt: now });
      this.adjustments.push({ id: loser.id, kind: 'removed' });
    }
  }

  result(): ResolveResult<T> {
    const entries = [...this.byId.values()];
    return {
      entries,
      changed: entries.filter((e) => this.changedIds.has(e.id)),
      adjustments: this.adjustments,
    };
  }
}

/** Earlier start first; with equal start the one saved last counts as the later one. */
function compareForSync(a: OverlapEntry, b: OverlapEntry): number {
  return (
    startMs(a) - startMs(b) ||
    Date.parse(a.updatedAt) - Date.parse(b.updatedAt) ||
    a.id.localeCompare(b.id)
  );
}

/**
 * Automatic resolution after a sync (ADR-0015): of two overlapping entries the one that
 * started earlier gives way. Two running entries: the earlier one ends when the later starts.
 * Partial overlap: the earlier one is trimmed. Containment: the outer one is split.
 * Parts of zero length are dropped; an entry with nothing left is deleted (ADR-0021).
 */
export function resolveOverlaps<T extends OverlapEntry>(
  entries: readonly T[],
  options: ResolveOptions,
): ResolveResult<T> {
  const resolver = new Resolver(entries, options);
  for (;;) {
    const sorted = resolver.active().sort(compareForSync);
    const i = sorted.findIndex((e, k) => k > 0 && overlaps(sorted[k - 1] as T, e));
    if (i < 0) return resolver.result();
    resolver.carve(sorted[i - 1] as T, sorted[i] as T);
  }
}

/**
 * Makes room for a new or edited entry (UC-04, UC-05 after confirmation): every overlapping
 * entry gives way to the candidate, whichever started first. The candidate itself is added
 * or replaced in the result. Call `findOverlaps` first to ask the user.
 */
export function makeRoomFor<T extends OverlapEntry>(
  candidate: T,
  entries: readonly T[],
  options: ResolveOptions,
): ResolveResult<T> {
  const others = entries.filter((e) => e.id !== candidate.id);
  const resolver = new Resolver([...others, candidate], options);
  for (const loser of findOverlaps(candidate, resolver.active())) resolver.carve(loser, candidate);
  const result = resolver.result();
  return { ...result, changed: [candidate, ...result.changed] };
}
