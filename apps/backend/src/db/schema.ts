// SQLite schema. Instants are ISO 8601 UTC text, dates are YYYY-MM-DD text.

import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const syncColumns = {
  id: text('id').primaryKey(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  serverRev: integer('server_rev').notNull(),
};

export const entries = sqliteTable(
  'entries',
  {
    ...syncColumns,
    start: text('start').notNull(),
    end: text('end'),
    category: text('category', { enum: ['organisation', 'arbeit', 'meeting', 'pause'] }).notNull(),
    title: text('title').notNull(),
    jiraId: text('jira_id'),
  },
  (t) => [index('entries_server_rev').on(t.serverRev), index('entries_start').on(t.start)],
);

export const absences = sqliteTable(
  'absences',
  {
    ...syncColumns,
    date: text('date').notNull(),
    type: text('type', { enum: ['urlaub', 'krank'] }).notNull(),
    halfDay: integer('half_day', { mode: 'boolean' }).notNull(),
  },
  (t) => [index('absences_server_rev').on(t.serverRev), index('absences_date').on(t.date)],
);

export const targetHours = sqliteTable(
  'target_hours',
  {
    ...syncColumns,
    validFrom: text('valid_from').notNull(),
    weeklyTargetMinutes: integer('weekly_target_minutes').notNull(),
  },
  (t) => [index('target_hours_server_rev').on(t.serverRev)],
);

/** A single row with id 1. */
export const settings = sqliteTable('settings', {
  id: integer('id').primaryKey(),
  balanceStartDate: text('balance_start_date').notNull(),
  balanceStartMinutes: integer('balance_start_minutes').notNull(),
  reminderAfterMinutes: integer('reminder_after_minutes').notNull(),
  reminderAtTime: text('reminder_at_time').notNull(),
  updatedAt: text('updated_at').notNull(),
  serverRev: integer('server_rev').notNull(),
});

/** Server revision counter for the sync cursor (ADR-0018); a single row with id 1. */
export const syncState = sqliteTable('sync_state', {
  id: integer('id').primaryKey(),
  rev: integer('rev').notNull(),
});

export const users = sqliteTable('users', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
});

export const sessions = sqliteTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  kind: text('kind', { enum: ['web', 'app'] }).notNull(),
  createdAt: text('created_at').notNull(),
  lastUsedAt: text('last_used_at').notNull(),
  /** Null for app sessions: valid until logout. */
  expiresAt: text('expires_at'),
});
