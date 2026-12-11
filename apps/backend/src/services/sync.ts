// Sync (ADR-0007, ADR-0015, ADR-0018): last write wins per row, then automatic overlap resolution.

import { randomUUID } from 'node:crypto';
import { gt } from 'drizzle-orm';
import { resolveOverlaps, type SyncRequest, type SyncResponse } from '@wtt/shared';
import type { Db, Executor } from '../db/client';
import { currentRev } from '../db/rev';
import { absences, entries, settings, targetHours } from '../db/schema';
import { activeEntries, getEntry, saveEntry } from './entries';
import {
  getAbsence,
  getSettings,
  getTargetHours,
  saveAbsence,
  saveSettings,
  saveTargetHours,
} from './records';

/** True if the incoming version should replace the stored one (newer `updatedAt` wins). */
function wins(incoming: { updatedAt: string }, stored: { updatedAt: string } | undefined): boolean {
  return !stored || Date.parse(incoming.updatedAt) > Date.parse(stored.updatedAt);
}

function changesSince(tx: Executor, since: number): SyncResponse['changes'] {
  const settingsRow = tx.select().from(settings).where(gt(settings.serverRev, since)).get();
  let settingsChange: SyncResponse['changes']['settings'] = null;
  if (settingsRow) {
    const { id, ...rest } = settingsRow;
    settingsChange = rest;
  }
  return {
    entries: tx
      .select()
      .from(entries)
      .where(gt(entries.serverRev, since))
      .orderBy(entries.serverRev)
      .all(),
    absences: tx
      .select()
      .from(absences)
      .where(gt(absences.serverRev, since))
      .orderBy(absences.serverRev)
      .all(),
    targetHours: tx
      .select()
      .from(targetHours)
      .where(gt(targetHours.serverRev, since))
      .orderBy(targetHours.serverRev)
      .all(),
    settings: settingsChange,
  };
}

export function sync(db: Db, request: SyncRequest, now: Date): SyncResponse {
  const nowIso = now.toISOString();
  return db.transaction((tx) => {
    const { changes } = request;
    for (const e of changes.entries) if (wins(e, getEntry(tx, e.id))) saveEntry(tx, e);
    for (const a of changes.absences) if (wins(a, getAbsence(tx, a.id))) saveAbsence(tx, a);
    for (const t of changes.targetHours)
      if (wins(t, getTargetHours(tx, t.id))) saveTargetHours(tx, t);
    if (changes.settings && wins(changes.settings, getSettings(tx)))
      saveSettings(tx, changes.settings);

    const resolved = resolveOverlaps(activeEntries(tx), { now: nowIso, newId: randomUUID });
    for (const e of resolved.changed) saveEntry(tx, e);
    const adjusted = new Set<string>();
    for (const a of resolved.adjustments) {
      adjusted.add(a.id);
      if (a.splitId) adjusted.add(a.splitId);
    }

    return {
      cursor: currentRev(tx),
      serverTime: nowIso,
      changes: changesSince(tx, request.since),
      adjustedEntryIds: [...adjusted],
    };
  });
}
