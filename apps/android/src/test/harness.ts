// Test helpers: a real SQLite database in memory behind the SqlDb interface, and a clock.

import Database from 'better-sqlite3';
import { berlinLocalToUtc, type IsoDate } from '@wtt/shared';
import { migrate } from '../db/migrations';
import type { SqlDb } from '../db/sql';
import { LocalStore } from '../store/store';

export function memoryDb(): SqlDb {
  const db = new Database(':memory:');
  return {
    exec: (sql) => {
      db.exec(sql);
    },
    run: (sql, params = []) => {
      db.prepare(sql).run(...params);
    },
    all: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.prepare(sql).all(...params) as T[],
    get: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.prepare(sql).get(...params) as T | undefined,
    transaction: (fn) => db.transaction(fn)(),
  };
}

let counter = 0;

/** A valid UUID v4 with a running number. */
export function uuid(): string {
  return `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;
}

/** Berlin wall-clock time as a UTC instant. */
export const at = (date: IsoDate, time: string): string => berlinLocalToUtc(date, time);

export function setup(start = at('2026-12-09', '08:00')) {
  let now = new Date(start);
  const db = memoryDb();
  migrate(db);
  const store = new LocalStore(db, { now: () => now, newId: uuid });
  return {
    db,
    store,
    now: () => now,
    /** Moves the clock to a Berlin time on the same or another day. */
    setClock: (date: IsoDate, time: string, seconds = 0) => {
      now = new Date(Date.parse(at(date, time)) + seconds * 1000);
    },
  };
}
