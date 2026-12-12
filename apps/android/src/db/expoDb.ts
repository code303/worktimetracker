// SqlDb on top of expo-sqlite's synchronous API.

import { openDatabaseSync } from 'expo-sqlite';
import type { SqlDb } from './sql';

export function openExpoDb(name = 'worktimetracker.db'): SqlDb {
  const db = openDatabaseSync(name);
  return {
    exec: (sql) => db.execSync(sql),
    run: (sql, params = []) => {
      db.runSync(sql, params);
    },
    all: <T>(sql: string, params: (string | number | null)[] = []) => db.getAllSync<T>(sql, params),
    get: <T>(sql: string, params: (string | number | null)[] = []) =>
      db.getFirstSync<T>(sql, params) ?? undefined,
    transaction: (fn) => db.withTransactionSync(fn),
  };
}
