// Daily backup with VACUUM INTO into a second volume, keeping the newest 30 (ADR-0020).

import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type Database from 'better-sqlite3';
import { toBerlinDate } from '@wtt/shared';

export const KEEP_BACKUPS = 30;
const FILE = /^wtt-\d{4}-\d{2}-\d{2}\.sqlite$/;
const HOUR_MS = 3_600_000;

export const backupFileName = (now: Date): string => `wtt-${toBerlinDate(now)}.sqlite`;

/** Writes today's backup if it does not exist yet and removes old ones. Returns the new file. */
export function runBackup(sqlite: Database.Database, dir: string, now: Date): string | null {
  mkdirSync(dir, { recursive: true });
  const target = join(dir, backupFileName(now));
  let created: string | null = null;
  if (!existsSync(target)) {
    // Write to a temporary file first, so that an interrupted backup never looks complete.
    const temp = `${target}.tmp`;
    rmSync(temp, { force: true });
    sqlite.prepare('VACUUM INTO ?').run(temp);
    renameSync(temp, target);
    created = target;
  }
  const files = readdirSync(dir)
    .filter((f) => FILE.test(f))
    .sort()
    .reverse();
  for (const old of files.slice(KEEP_BACKUPS)) rmSync(join(dir, old));
  return created;
}

export interface BackupLogger {
  info: (msg: string) => void;
  error: (err: unknown, msg: string) => void;
}

/** Runs the backup now and then every hour; returns a function that stops the schedule. */
export function scheduleBackups(
  sqlite: Database.Database,
  dir: string,
  now: () => Date,
  log: BackupLogger,
): () => void {
  const tick = (): void => {
    try {
      const file = runBackup(sqlite, dir, now());
      if (file) log.info(`Backup erstellt: ${file}`);
    } catch (err) {
      log.error(err, 'Backup fehlgeschlagen');
    }
  };
  tick();
  const timer = setInterval(tick, HOUR_MS);
  timer.unref();
  return () => clearInterval(timer);
}
