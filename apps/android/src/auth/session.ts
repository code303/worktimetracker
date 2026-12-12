// The login stays on the device (UC-17.2): server address, user name and token in secure storage.

import * as SecureStore from 'expo-secure-store';

export interface Session {
  baseUrl: string;
  username: string;
  /** null after a 401: the user must log in again, local data stays. */
  token: string | null;
}

const KEY = 'session';

export async function loadSession(): Promise<Session | null> {
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
}

export async function saveSession(session: Session): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(session));
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
}
