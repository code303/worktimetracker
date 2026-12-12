// The app's local data (ADR-0007): every action reads and writes here, online or offline.
// Changed records are marked dirty until the sync has uploaded them (UC-15).

import {
  DEFAULT_REMINDER_AFTER_MINUTES,
  DEFAULT_REMINDER_AT_TIME,
  findOverlaps,
  makeRoomFor,
  toBerlinDate,
  truncateToMinute,
  type Absence,
  type AbsenceType,
  type Adjustment,
  type CalcInput,
  type Entry,
  type IsoDate,
  type Settings,
  type SyncChanges,
  type TargetHours,
} from '@wtt/shared';
import type { SqlDb } from '../db/sql';

interface Records {
  entry: Entry;
  absence: Absence;
  target: TargetHours;
  settings: Settings;
}
export type Kind = keyof Records;

/** The settings record has a fixed local id. */
const SETTINGS_ID = 'settings';

export type EntryFields = Pick<Entry, 'category' | 'title' | 'jiraId'>;
export type EntryInput = Pick<Entry, 'start' | 'end' | 'category' | 'title' | 'jiraId'>;

export type SaveOutcome =
  | { ok: true; entry: Entry; adjustments: Adjustment[] }
  /** Overlaps found: nothing was saved; `adjustments` is the proposal (ADR-0015). */
  | { ok: false; conflicts: Entry[]; adjustments: Adjustment[] };

export interface StoreDeps {
  now: () => Date;
  newId: () => string;
}

/** A record version that was sent to the server. */
export interface SentVersion {
  kind: Kind;
  id: string;
  updatedAt: string;
}

export class LocalStore {
  /** Parsed records per kind; the live totals re-read the store every second. */
  private readonly cache = new Map<Kind, unknown[]>();

  constructor(
    private readonly db: SqlDb,
    private readonly deps: StoreDeps,
  ) {}

  // --- Generic record access ---

  private list<K extends Kind>(kind: K): Records[K][] {
    const cached = this.cache.get(kind);
    if (cached) return cached as Records[K][];
    const records = this.db
      .all<{ data: string }>('SELECT data FROM records WHERE kind = ?', [kind])
      .map((row) => JSON.parse(row.data) as Records[K]);
    this.cache.set(kind, records);
    return records;
  }

  private find<K extends Kind>(kind: K, id: string): { record: Records[K]; dirty: boolean } | null {
    const row = this.db.get<{ data: string; dirty: number }>(
      'SELECT data, dirty FROM records WHERE kind = ? AND id = ?',
      [kind, id],
    );
    return row ? { record: JSON.parse(row.data) as Records[K], dirty: row.dirty === 1 } : null;
  }

  private put<K extends Kind>(kind: K, id: string, record: Records[K], dirty: boolean): void {
    this.db.run(
      `INSERT INTO records (kind, id, data, dirty) VALUES (?, ?, ?, ?)
       ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data, dirty = excluded.dirty`,
      [kind, id, JSON.stringify(record), dirty ? 1 : 0],
    );
    this.cache.delete(kind);
  }

  private nowIso(): string {
    return this.deps.now().toISOString();
  }

  // --- Entries (UC-01 to UC-05) ---

  /** All entries that are not deleted, ordered by start. */
  entries(): Entry[] {
    return this.list('entry')
      .filter((e) => e.deletedAt === null)
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  /** Entries whose Berlin start date lies in the range (an entry over midnight counts to its start). */
  entriesBetween(from: IsoDate, to: IsoDate): Entry[] {
    return this.entries().filter((e) => {
      const day = toBerlinDate(e.start);
      return day >= from && day <= to;
    });
  }

  entry(id: string): Entry | undefined {
    return this.find('entry', id)?.record;
  }

  running(): Entry | undefined {
    return this.entries()
      .filter((e) => e.end === null)
      .at(-1);
  }

  private writeEntries(entries: Entry[]): void {
    for (const e of entries) this.put('entry', e.id, e, true);
  }

  /** Starts a live entry now; a running entry ends seamlessly (UC-01). */
  start(fields: EntryFields): Entry {
    const now = this.deps.now();
    const entry: Entry = {
      ...fields,
      id: this.deps.newId(),
      start: truncateToMinute(now),
      end: null,
      updatedAt: now.toISOString(),
      deletedAt: null,
    };
    this.transaction(() => {
      const room = makeRoomFor(entry, this.entries(), {
        now: now.toISOString(),
        newId: this.deps.newId,
      });
      this.writeEntries(room.changed);
    });
    return entry;
  }

  /** Stops the running entry (UC-02); one stopped in its first minute has no duration and is removed. */
  stop(): Entry | null {
    const running = this.running();
    if (!running) return null;
    const now = this.nowIso();
    const end = truncateToMinute(now);
    const stopped: Entry =
      Date.parse(end) > Date.parse(running.start)
        ? { ...running, end, updatedAt: now }
        : { ...running, deletedAt: now, updatedAt: now };
    this.writeEntries([stopped]);
    return stopped;
  }

  /**
   * Adds (no `id`) or edits an entry (UC-04, UC-05). Overlaps are only resolved with
   * `resolve`; otherwise the proposal comes back and nothing is saved.
   */
  save(input: EntryInput, options: { id?: string; resolve: boolean }): SaveOutcome {
    const now = this.nowIso();
    const existing = options.id === undefined ? undefined : this.entry(options.id);
    const candidate: Entry = {
      ...input,
      jiraId: input.jiraId?.trim() ? input.jiraId.trim() : null,
      title: input.title.trim(),
      id: existing?.id ?? this.deps.newId(),
      updatedAt: now,
      deletedAt: null,
    };
    if (candidate.end !== null && Date.parse(candidate.end) <= Date.parse(candidate.start)) {
      throw new RangeError('Das Ende muss nach dem Beginn liegen');
    }
    let outcome: SaveOutcome = { ok: true, entry: candidate, adjustments: [] };
    this.transaction(() => {
      const others = this.entries();
      const conflicts = findOverlaps(candidate, others);
      const room = makeRoomFor(candidate, others, { now, newId: this.deps.newId });
      if (conflicts.length > 0 && !options.resolve) {
        outcome = { ok: false, conflicts, adjustments: room.adjustments };
        return;
      }
      this.writeEntries(room.changed);
      outcome = { ok: true, entry: candidate, adjustments: room.adjustments };
    });
    return outcome;
  }

  /** Deletes an entry (soft delete, synchronised like any change). */
  remove(id: string): void {
    const entry = this.entry(id);
    if (!entry || entry.deletedAt !== null) return;
    const now = this.nowIso();
    this.writeEntries([{ ...entry, deletedAt: now, updatedAt: now }]);
  }

  // --- Absences (UC-07) ---

  absences(): Absence[] {
    return this.list('absence').filter((a) => a.deletedAt === null);
  }

  absenceOn(date: IsoDate): Absence | undefined {
    return this.absences().find((a) => a.date === date);
  }

  /** Marks a day; an existing absence on that day is replaced (one per day). */
  setAbsence(date: IsoDate, type: AbsenceType, halfDay: boolean): Absence {
    const now = this.nowIso();
    const absence: Absence = {
      id: this.deps.newId(),
      date,
      type,
      halfDay,
      updatedAt: now,
      deletedAt: null,
    };
    this.transaction(() => {
      const old = this.absenceOn(date);
      if (old) this.put('absence', old.id, { ...old, deletedAt: now, updatedAt: now }, true);
      this.put('absence', absence.id, absence, true);
    });
    return absence;
  }

  removeAbsence(id: string): void {
    const found = this.find('absence', id);
    if (!found || found.record.deletedAt !== null) return;
    const now = this.nowIso();
    this.put('absence', id, { ...found.record, deletedAt: now, updatedAt: now }, true);
  }

  // --- Target hours and settings (edited in the web, read here) ---

  targets(): TargetHours[] {
    return this.list('target');
  }

  /** Stored settings, or the defaults the server would create before the first sync. */
  settings(): Settings {
    return (
      this.find('settings', SETTINGS_ID)?.record ?? {
        balanceStartDate: toBerlinDate(this.deps.now()),
        balanceStartMinutes: 0,
        reminderAfterMinutes: DEFAULT_REMINDER_AFTER_MINUTES,
        reminderAtTime: DEFAULT_REMINDER_AT_TIME,
        updatedAt: new Date(0).toISOString(),
      }
    );
  }

  /** Input for the calculation rules in @wtt/shared. */
  calcInput(): CalcInput {
    return {
      entries: this.entries(),
      absences: this.absences(),
      targetHistory: this.targets(),
      now: this.nowIso(),
    };
  }

  // --- Sync support (ADR-0018) ---

  pendingCount(): number {
    return this.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM records WHERE dirty = 1')?.n ?? 0;
  }

  /** All local changes not yet uploaded, and the versions sent. */
  pendingChanges(): { changes: SyncChanges; sent: SentVersion[] } {
    const rows = this.db.all<{ kind: Kind; id: string; data: string }>(
      'SELECT kind, id, data FROM records WHERE dirty = 1',
    );
    const changes: SyncChanges = { entries: [], absences: [], targetHours: [], settings: null };
    const sent: SentVersion[] = [];
    for (const row of rows) {
      const record = JSON.parse(row.data) as Records[Kind];
      sent.push({ kind: row.kind, id: row.id, updatedAt: record.updatedAt });
      if (row.kind === 'entry') changes.entries.push(record as Entry);
      else if (row.kind === 'absence') changes.absences.push(record as Absence);
      else if (row.kind === 'target') changes.targetHours.push(record as TargetHours);
      else changes.settings = record as Settings;
    }
    return { changes, sent };
  }

  /**
   * Takes over a record from the server. A local version that changed after the upload
   * (dirty and newer) is kept; it goes up with the next sync. Idempotent.
   */
  applyRemote<K extends Kind>(kind: K, record: Records[K] & { id?: string }): void {
    const id = kind === 'settings' ? SETTINGS_ID : (record.id as string);
    const local = this.find(kind, id);
    if (local?.dirty && Date.parse(local.record.updatedAt) > Date.parse(record.updatedAt)) return;
    this.put(kind, id, record, false);
  }

  /** Clears the dirty mark of records still in the version that was uploaded. */
  markSynced(sent: SentVersion[]): void {
    for (const s of sent) {
      const local = this.find(s.kind, s.id);
      if (local?.dirty && local.record.updatedAt === s.updatedAt) {
        this.db.run('UPDATE records SET dirty = 0 WHERE kind = ? AND id = ?', [s.kind, s.id]);
      }
    }
  }

  meta(key: string): string | undefined {
    return this.db.get<{ value: string }>('SELECT value FROM meta WHERE key = ?', [key])?.value;
  }

  setMeta(key: string, value: string): void {
    this.db.run(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
      [key, value],
    );
  }

  /** Highest server revision received (ADR-0018); 0 before the first sync. */
  cursor(): number {
    return Number(this.meta('cursor') ?? 0);
  }

  /** Removes all local data, e.g. on logout (UC-17). */
  clear(): void {
    this.transaction(() => {
      this.db.run('DELETE FROM records');
      this.db.run('DELETE FROM meta');
    });
    this.cache.clear();
  }

  /** Runs several store calls atomically (used by the sync). */
  transaction(fn: () => void): void {
    try {
      this.db.transaction(fn);
    } finally {
      // A rollback may have undone cached writes.
      this.cache.clear();
    }
  }
}
