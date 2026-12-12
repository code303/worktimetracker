// Local schema. Records are stored as JSON per kind; the app holds one person's data, so
// loading a kind completely is cheap and keeps the mapping trivial.

import type { SqlDb } from './sql';

const MIGRATIONS: string[] = [
  `CREATE TABLE records (
     kind TEXT NOT NULL,          -- entry | absence | target | settings
     id TEXT NOT NULL,
     data TEXT NOT NULL,          -- the record as JSON, without serverRev
     dirty INTEGER NOT NULL,      -- 1 = changed locally, not yet uploaded (UC-15)
     PRIMARY KEY (kind, id)
   );
   CREATE INDEX records_dirty ON records (dirty) WHERE dirty = 1;
   CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`,
];

/** Brings the database to the latest schema, tracked in PRAGMA user_version. */
export function migrate(db: SqlDb): void {
  const version = db.get<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  for (let v = version; v < MIGRATIONS.length; v++) {
    db.transaction(() => {
      db.exec(MIGRATIONS[v] as string);
      db.exec(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
