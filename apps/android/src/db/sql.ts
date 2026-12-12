// Minimal synchronous SQL interface: expo-sqlite in the app, better-sqlite3 in tests.

export type SqlValue = string | number | null;

export interface SqlDb {
  exec(sql: string): void;
  run(sql: string, params?: SqlValue[]): void;
  all<T>(sql: string, params?: SqlValue[]): T[];
  get<T>(sql: string, params?: SqlValue[]): T | undefined;
  /** Runs `fn` in a transaction; an exception rolls it back. */
  transaction(fn: () => void): void;
}
