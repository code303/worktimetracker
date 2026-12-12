// Shared state of the logged-in app: local store, API, sync status and notices.

import { createContext, useContext, useEffect, useState } from 'react';
import type { Session } from '../auth/session';
import type { LocalStore } from '../store/store';
import type { Api } from '../sync/api';

export interface SyncStatus {
  running: boolean;
  /** Message of the last failed sync, e.g. offline. */
  error: string | null;
  lastSync: string | null;
}

/** Opens the entry form, e.g. from "Endzeit wählen" in a reminder (UC-19). */
export interface EditRequest {
  entryId: string;
  end: string;
}

export interface AppContextValue {
  store: LocalStore;
  api: Api;
  session: Session;
  /** Increases on every change, so screens read the store again. */
  version: number;
  /** Call after every local change: re-renders and replans reminders. */
  changed: () => void;
  sync: () => Promise<void>;
  status: SyncStatus;
  pending: number;
  logout: () => void;
  editRequest: EditRequest | null;
  clearEditRequest: () => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp outside of AppContext');
  return value;
}

/** The current time, updated every `intervalMs`. */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
