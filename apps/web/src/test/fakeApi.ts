// In-memory backend for component tests, built on the same shared rules as the real one.

import { vi, type Mocked } from 'vitest';
import {
  findOverlaps,
  makeRoomFor,
  rangeSummary,
  recentTitles,
  timeAccount,
  toBerlinDate,
  truncateToMinute,
  type Absence,
  type Entry,
  type Settings,
  type TargetHours,
} from '@wtt/shared';
import type { Api, SaveResult } from '../api/api';
import { ApiError } from '../api/client';

let counter = 0;
export const uuid = (): string => `00000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

export interface FakeState {
  loggedIn: boolean;
  entries: Entry[];
  absences: Absence[];
  targets: TargetHours[];
  settings: Settings;
}

export function makeEntry(start: string, end: string | null, extra: Partial<Entry> = {}): Entry {
  return {
    id: uuid(),
    start,
    end,
    category: 'arbeit',
    title: 'Aufgabe',
    jiraId: null,
    updatedAt: '2026-12-01T00:00:00.000Z',
    deletedAt: null,
    ...extra,
  };
}

export function createFakeApi(initial: Partial<FakeState> = {}) {
  const state: FakeState = {
    loggedIn: true,
    entries: [],
    absences: [],
    targets: [],
    settings: {
      balanceStartDate: '2026-12-01',
      balanceStartMinutes: 0,
      reminderAfterMinutes: 600,
      reminderAtTime: '19:00',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
    ...initial,
  };
  const nowIso = () => new Date().toISOString();
  const active = () => state.entries.filter((e) => e.deletedAt === null);
  const inRange = (date: string, from: string, to: string) => date >= from && date <= to;
  const apply = (changed: Entry[]) => {
    for (const e of changed) {
      const i = state.entries.findIndex((x) => x.id === e.id);
      if (i >= 0) state.entries[i] = e;
      else state.entries.push(e);
    }
  };
  const save = (candidate: Entry, resolve: boolean): SaveResult => {
    const room = makeRoomFor(candidate, active(), { now: nowIso(), newId: uuid });
    const conflicts = findOverlaps(candidate, active());
    if (conflicts.length > 0 && !resolve) {
      throw new ApiError(409, 'overlap', 'Überschneidung', {
        conflicts,
        proposal: { changed: room.changed, adjustments: room.adjustments },
      });
    }
    apply(room.changed);
    return { entry: candidate, changed: room.changed, adjustments: room.adjustments };
  };
  const calcInput = () => ({
    entries: active(),
    absences: state.absences,
    targetHistory: state.targets,
    now: nowIso(),
  });
  const guard = () => {
    if (!state.loggedIn) throw new ApiError(401, 'unauthorized', 'Bitte anmelden');
  };

  const impl: Api = {
    me: async () => {
      guard();
      return { username: 'toni' };
    },
    login: async (_username, password) => {
      if (password !== 'richtig')
        throw new ApiError(401, 'invalid_credentials', 'Benutzername oder Passwort falsch');
      state.loggedIn = true;
      return { username: 'toni' };
    },
    logout: async () => {
      state.loggedIn = false;
    },
    entries: async (from, to) =>
      active()
        .filter((e) => inRange(toBerlinDate(e.start), from, to))
        .sort((a, b) => a.start.localeCompare(b.start)),
    running: async () => ({ entry: active().find((e) => e.end === null) ?? null }),
    recent: async (category) => recentTitles(active(), category),
    start: async (fields) => {
      const entry = makeEntry(truncateToMinute(new Date()), null, {
        ...fields,
        updatedAt: nowIso(),
      });
      return save(entry, true);
    },
    stop: async () => {
      const running = active().find((e) => e.end === null);
      if (!running) throw new ApiError(409, 'not_running', 'Es läuft kein Eintrag');
      const entry = { ...running, end: truncateToMinute(new Date()) };
      apply([entry]);
      return { entry };
    },
    createEntry: async (input, resolve) =>
      save(makeEntry(input.start, input.end, { ...input, updatedAt: nowIso() }), resolve),
    updateEntry: async (id, input, resolve) => {
      const existing = state.entries.find((e) => e.id === id) as Entry;
      return save({ ...existing, ...input, updatedAt: nowIso() }, resolve);
    },
    deleteEntry: async (id) => {
      apply(state.entries.filter((e) => e.id === id).map((e) => ({ ...e, deletedAt: nowIso() })));
    },
    absences: async (from, to) => state.absences.filter((a) => inRange(a.date, from, to)),
    createAbsence: async (input) => {
      const absence: Absence = { ...input, id: uuid(), updatedAt: nowIso(), deletedAt: null };
      state.absences = [...state.absences.filter((a) => a.date !== input.date), absence];
      return absence;
    },
    absenceRange: async () => [],
    deleteAbsence: async (id) => {
      state.absences = state.absences.filter((a) => a.id !== id);
    },
    targetHours: async () => state.targets,
    createTargetHours: async (input) => {
      const value: TargetHours = { ...input, id: uuid(), updatedAt: nowIso(), deletedAt: null };
      state.targets.push(value);
      return value;
    },
    deleteTargetHours: async () => undefined,
    settings: async () => state.settings,
    updateSettings: async (input) => {
      state.settings = { ...input, updatedAt: nowIso() };
      return state.settings;
    },
    report: async (from, to) => ({
      ...rangeSummary(from, to, calcInput()),
      categories: { organisation: 0, arbeit: 0, meeting: 0, pause: 0 },
    }),
    account: async () => {
      const today = toBerlinDate(new Date());
      return timeAccount(today, state.settings, calcInput());
    },
    exportUrl: (from, to) => `/api/export.csv?from=${from}&to=${to}`,
  };
  // Every function becomes a spy, so tests can check the calls.
  const api = Object.fromEntries(
    Object.entries(impl).map(([key, fn]) => [key, vi.fn(fn as (...args: never[]) => unknown)]),
  ) as unknown as Mocked<Api>;
  return { api, state };
}
