import { eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { sessions, users } from '../db/schema';
import { hashPassword } from './password';

export const MIN_PASSWORD_LENGTH = 10;

/**
 * Creates the single user, or renames it and sets a new password (ADR-0020).
 * Resetting the password ends all sessions.
 */
export async function createOrResetUser(
  db: Db,
  username: string,
  password: string,
): Promise<'created' | 'updated'> {
  const name = username.trim();
  if (!name) throw new Error('Benutzername darf nicht leer sein');
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen haben`);
  }
  const passwordHash = await hashPassword(password);
  return db.transaction((tx) => {
    const existing = tx.select().from(users).get();
    if (!existing) {
      tx.insert(users).values({ username: name, passwordHash }).run();
      return 'created';
    }
    tx.update(users).set({ username: name, passwordHash }).where(eq(users.id, existing.id)).run();
    tx.delete(sessions).where(eq(sessions.userId, existing.id)).run();
    return 'updated';
  });
}
