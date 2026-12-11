// Sessions: random tokens, stored only as SHA-256 hashes. Web sessions expire, app sessions not.

import { createHash, randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { sessions, users } from '../db/schema';

export const WEB_SESSION_DAYS = 30;
const DAY_MS = 86_400_000;

export type SessionKind = 'web' | 'app';

export interface SessionInfo {
  tokenHash: string;
  userId: number;
  username: string;
  kind: SessionKind;
  /** True if a web session was extended by this request (the cookie must be renewed). */
  renewed: boolean;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

const webExpiry = (now: Date): string =>
  new Date(now.getTime() + WEB_SESSION_DAYS * DAY_MS).toISOString();

export function createSession(db: Db, userId: number, kind: SessionKind, now: Date): string {
  const token = randomBytes(32).toString('base64url');
  db.insert(sessions)
    .values({
      tokenHash: hashToken(token),
      userId,
      kind,
      createdAt: now.toISOString(),
      lastUsedAt: now.toISOString(),
      expiresAt: kind === 'web' ? webExpiry(now) : null,
    })
    .run();
  return token;
}

/** Looks up a session; extends web sessions at most once a day. */
export function findSession(db: Db, token: string, now: Date): SessionInfo | null {
  const tokenHash = hashToken(token);
  const row = db
    .select({ session: sessions, username: users.username })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, tokenHash))
    .get();
  if (!row) return null;
  const { session } = row;
  if (session.expiresAt !== null && Date.parse(session.expiresAt) <= now.getTime()) {
    db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
    return null;
  }
  const renewed = now.getTime() - Date.parse(session.lastUsedAt) >= DAY_MS;
  if (renewed) {
    db.update(sessions)
      .set({
        lastUsedAt: now.toISOString(),
        expiresAt: session.kind === 'web' ? webExpiry(now) : null,
      })
      .where(eq(sessions.tokenHash, tokenHash))
      .run();
  }
  return { tokenHash, userId: session.userId, username: row.username, kind: session.kind, renewed };
}

export function deleteSession(db: Db, tokenHash: string): void {
  db.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
}
