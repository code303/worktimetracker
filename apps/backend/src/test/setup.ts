// Test harness: in-memory database with real migrations, a controllable clock and a logged-in client.

import type { FastifyInstance, InjectOptions, LightMyRequestResponse } from 'fastify';
import { buildApp } from '../app';
import { createOrResetUser } from '../auth/users';
import { openDatabase, type Db } from '../db/client';

export const USER = 'toni';
export const PASSWORD = 'geheim-passwort';

export interface Harness {
  app: FastifyInstance;
  db: Db;
  clock: { set: (iso: string) => void; advance: (minutes: number) => void; now: () => Date };
  token: string;
  /** Authenticated request with the app token. */
  api: (
    method: InjectOptions['method'],
    url: string,
    payload?: unknown,
  ) => Promise<LightMyRequestResponse>;
  close: () => Promise<void>;
}

/** Default clock: Wednesday 09.12.2026, 10:00 in Berlin. */
export async function setup(start = '2026-12-09T09:00:00.000Z'): Promise<Harness> {
  const db = openDatabase(':memory:');
  let current = new Date(start);
  const clock = {
    set: (iso: string) => {
      current = new Date(iso);
    },
    advance: (minutes: number) => {
      current = new Date(current.getTime() + minutes * 60_000);
    },
    now: () => current,
  };
  const app = await buildApp({ db, now: () => current, cookieSecure: false });
  await createOrResetUser(db, USER, PASSWORD);
  const login = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: USER, password: PASSWORD, client: 'app' },
  });
  const token = login.json<{ token: string }>().token;
  const api: Harness['api'] = (method, url, payload) =>
    app.inject({
      method,
      url,
      headers: { authorization: `Bearer ${token}` },
      ...(payload === undefined ? {} : { payload: payload as InjectOptions['payload'] }),
    });
  return {
    app,
    db,
    clock,
    token,
    api,
    close: async () => {
      await app.close();
      db.$client.close();
    },
  };
}
