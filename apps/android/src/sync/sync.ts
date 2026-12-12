// One sync round (UC-16, ADR-0018): upload local changes, take over the server's changes since
// the cursor. Overlaps are resolved by the server (ADR-0015); the app adopts its result.

import type { Entry } from '@wtt/shared';
import type { LocalStore } from '../store/store';
import { ApiError, type Api } from './api';

export type SyncResult =
  | {
      ok: true;
      /** Entries the server stopped, trimmed or split while resolving overlaps (UC-16.6). */
      adjusted: Entry[];
      /** Server clock minus device clock in minutes (ADR-0007). */
      clockSkewMinutes: number;
    }
  | { ok: false; error: ApiError };

export async function syncOnce(store: LocalStore, api: Api, now: () => Date): Promise<SyncResult> {
  const { changes, sent } = store.pendingChanges();
  let response;
  try {
    response = await api.sync({ since: store.cursor(), changes });
  } catch (error) {
    if (error instanceof ApiError) return { ok: false, error };
    throw error;
  }
  const received = now();
  store.transaction(() => {
    for (const { serverRev, ...entry } of response.changes.entries)
      store.applyRemote('entry', entry);
    for (const { serverRev, ...absence } of response.changes.absences)
      store.applyRemote('absence', absence);
    for (const { serverRev, ...target } of response.changes.targetHours)
      store.applyRemote('target', target);
    if (response.changes.settings) {
      const { serverRev, ...settings } = response.changes.settings;
      store.applyRemote('settings', settings);
    }
    store.markSynced(sent);
    store.setMeta('cursor', String(response.cursor));
    store.setMeta('lastSync', received.toISOString());
  });
  const adjusted = response.adjustedEntryIds
    .map((id) => store.entry(id))
    .filter((e): e is Entry => e !== undefined);
  return {
    ok: true,
    adjusted,
    clockSkewMinutes: Math.round((Date.parse(response.serverTime) - received.getTime()) / 60_000),
  };
}
