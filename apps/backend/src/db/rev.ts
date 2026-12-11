import { sql } from 'drizzle-orm';
import type { Executor } from './client';
import { syncState } from './schema';

/** Increments and returns the server revision (ADR-0018). Call inside a transaction. */
export function nextRev(tx: Executor): number {
  const row = tx
    .insert(syncState)
    .values({ id: 1, rev: 1 })
    .onConflictDoUpdate({ target: syncState.id, set: { rev: sql`${syncState.rev} + 1` } })
    .returning({ rev: syncState.rev })
    .get();
  return row.rev;
}

/** The current server revision without changing it. */
export function currentRev(tx: Executor): number {
  return tx.select().from(syncState).get()?.rev ?? 0;
}
