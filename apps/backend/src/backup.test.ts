import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { backupFileName, runBackup, scheduleBackups } from './backup';
import { openDatabase, type Db } from './db/client';
import { users } from './db/schema';

let dir: string;
let db: Db;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'wtt-backup-'));
  db = openDatabase(':memory:');
  db.insert(users).values({ username: 'toni', passwordHash: 'x' }).run();
});

afterEach(() => {
  vi.useRealTimers();
  db.$client.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('backup (ADR-0020)', () => {
  it('names files after the Berlin date', () => {
    expect(backupFileName(new Date('2026-12-09T23:30:00.000Z'))).toBe('wtt-2026-12-10.sqlite');
  });

  it('writes a readable copy once per day', () => {
    const file = runBackup(db.$client, dir, new Date('2026-12-09T02:00:00.000Z'));
    expect(file).toBe(join(dir, 'wtt-2026-12-09.sqlite'));
    const copy = new Database(file as string, { readonly: true });
    expect(copy.prepare('SELECT username FROM users').all()).toEqual([{ username: 'toni' }]);
    copy.close();
    expect(runBackup(db.$client, dir, new Date('2026-12-09T20:00:00.000Z'))).toBeNull();
    expect(readdirSync(dir)).toEqual(['wtt-2026-12-09.sqlite']);
  });

  it('keeps the newest 30 backups and ignores other files', () => {
    writeFileSync(join(dir, 'notizen.txt'), 'bleibt');
    for (let day = 1; day <= 32; day++) {
      runBackup(db.$client, dir, new Date(Date.UTC(2026, 10, day, 12)));
    }
    const files = readdirSync(dir).sort();
    expect(files).toHaveLength(31);
    expect(files[0]).toBe('notizen.txt');
    expect(files[1]).toBe('wtt-2026-11-03.sqlite');
    expect(files.at(-1)).toBe('wtt-2026-12-02.sqlite');
  });

  it('replaces a leftover temporary file from an interrupted backup', () => {
    writeFileSync(join(dir, 'wtt-2026-12-09.sqlite.tmp'), 'kaputt');
    runBackup(db.$client, dir, new Date('2026-12-09T12:00:00.000Z'));
    expect(readdirSync(dir)).toEqual(['wtt-2026-12-09.sqlite']);
  });

  it('runs at start and then every hour', () => {
    vi.useFakeTimers();
    let now = new Date('2026-12-09T22:30:00.000Z');
    const log = { info: vi.fn(), error: vi.fn() };
    const stop = scheduleBackups(db.$client, dir, () => now, log);
    expect(existsSync(join(dir, 'wtt-2026-12-09.sqlite'))).toBe(true);
    now = new Date('2026-12-09T23:30:00.000Z');
    vi.advanceTimersByTime(3_600_000);
    expect(existsSync(join(dir, 'wtt-2026-12-10.sqlite'))).toBe(true);
    expect(log.info).toHaveBeenCalledTimes(2);
    stop();
  });

  it('logs failures instead of crashing', () => {
    const log = { info: vi.fn(), error: vi.fn() };
    db.$client.close();
    const stop = scheduleBackups(db.$client, dir, () => new Date(), log);
    expect(log.error).toHaveBeenCalledWith(expect.any(Error), 'Backup fehlgeschlagen');
    stop();
    db = openDatabase(':memory:'); // for afterEach
  });
});
