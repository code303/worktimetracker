// Typed access to the backend API; an interface so tests can provide a fake.

import type {
  Absence,
  AbsenceType,
  Adjustment,
  Category,
  Entry,
  IsoDate,
  RangeSummary,
  Settings,
  TargetHours,
  TimeAccount,
  TitleSuggestion,
} from '@wtt/shared';
import { request } from './client';

export interface EntryFields {
  category: Category;
  title: string;
  jiraId: string | null;
}

export interface EntryInput extends EntryFields {
  start: string;
  end: string | null;
}

export interface SaveResult {
  entry: Entry;
  changed: Entry[];
  adjustments: Adjustment[];
}

/** Details of a 409 "overlap" error (ADR-0021). */
export interface OverlapDetails {
  conflicts: Entry[];
  proposal: { changed: Entry[]; adjustments: Adjustment[] };
}

export type Report = RangeSummary & { categories: Record<Category, number> };

export type SettingsInput = Omit<Settings, 'updatedAt'>;

export interface Api {
  me: () => Promise<{ username: string }>;
  login: (username: string, password: string) => Promise<{ username: string }>;
  logout: () => Promise<void>;
  entries: (from: IsoDate, to: IsoDate) => Promise<Entry[]>;
  running: () => Promise<{ entry: Entry | null }>;
  recent: (category: Category) => Promise<TitleSuggestion[]>;
  start: (fields: EntryFields) => Promise<SaveResult>;
  stop: () => Promise<{ entry: Entry }>;
  createEntry: (input: EntryInput, resolve: boolean) => Promise<SaveResult>;
  updateEntry: (id: string, input: EntryInput, resolve: boolean) => Promise<SaveResult>;
  deleteEntry: (id: string) => Promise<void>;
  absences: (from: IsoDate, to: IsoDate) => Promise<Absence[]>;
  createAbsence: (input: {
    date: IsoDate;
    type: AbsenceType;
    halfDay: boolean;
  }) => Promise<Absence>;
  absenceRange: (input: { from: IsoDate; to: IsoDate; type: AbsenceType }) => Promise<Absence[]>;
  deleteAbsence: (id: string) => Promise<void>;
  targetHours: () => Promise<TargetHours[]>;
  createTargetHours: (input: {
    validFrom: IsoDate;
    weeklyTargetMinutes: number;
  }) => Promise<TargetHours>;
  deleteTargetHours: (id: string) => Promise<void>;
  settings: () => Promise<Settings>;
  updateSettings: (input: SettingsInput) => Promise<Settings>;
  report: (from: IsoDate, to: IsoDate) => Promise<Report>;
  account: () => Promise<TimeAccount>;
  exportUrl: (from: IsoDate, to: IsoDate) => string;
}

const range = (from: IsoDate, to: IsoDate): string => `from=${from}&to=${to}`;
const resolveQuery = (resolve: boolean): string => (resolve ? '?resolve=true' : '');

export const httpApi: Api = {
  me: () => request('GET', '/api/auth/me'),
  login: (username, password) =>
    request('POST', '/api/auth/login', { username, password, client: 'web' }),
  logout: () => request('POST', '/api/auth/logout'),
  entries: (from, to) => request('GET', `/api/entries?${range(from, to)}`),
  running: () => request('GET', '/api/entries/running'),
  recent: (category) => request('GET', `/api/entries/recent?category=${category}`),
  start: (fields) => request('POST', '/api/entries/start', fields),
  stop: () => request('POST', '/api/entries/stop'),
  createEntry: (input, resolve) => request('POST', `/api/entries${resolveQuery(resolve)}`, input),
  updateEntry: (id, input, resolve) =>
    request('PUT', `/api/entries/${id}${resolveQuery(resolve)}`, input),
  deleteEntry: (id) => request('DELETE', `/api/entries/${id}`),
  absences: (from, to) => request('GET', `/api/absences?${range(from, to)}`),
  createAbsence: (input) => request('POST', '/api/absences', input),
  absenceRange: (input) => request('POST', '/api/absences/range', input),
  deleteAbsence: (id) => request('DELETE', `/api/absences/${id}`),
  targetHours: () => request('GET', '/api/target-hours'),
  createTargetHours: (input) => request('POST', '/api/target-hours', input),
  deleteTargetHours: (id) => request('DELETE', `/api/target-hours/${id}`),
  settings: () => request('GET', '/api/settings'),
  updateSettings: (input) => request('PUT', '/api/settings', input),
  report: (from, to) => request('GET', `/api/report?${range(from, to)}`),
  account: () => request('GET', '/api/account'),
  exportUrl: (from, to) => `/api/export.csv?${range(from, to)}`,
};
