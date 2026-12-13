import { afterEach, describe, expect, it } from 'vitest';
import { loadConfig } from './config';
import { setup, type Harness } from './test/setup';

let h: Harness;
afterEach(async () => h.close());

describe('app', () => {
  it('reports health without a session', async () => {
    h = await setup();
    const response = await h.app.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok', timeZone: 'Europe/Berlin' });
  });

  it('answers unknown routes with 404 in the error format', async () => {
    h = await setup();
    const response = await h.api('GET', '/api/gibt-es-nicht');
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { code: 'not_found', message: 'Nicht gefunden' } });
  });

  it('accepts JSON bodies only', async () => {
    h = await setup();
    const response = await h.app.inject({
      method: 'POST',
      url: '/api/entries/start',
      headers: { authorization: `Bearer ${h.token}`, 'content-type': 'text/plain' },
      payload: '{"category":"arbeit"}',
    });
    expect(response.statusCode).toBe(415);
  });

  it('creates default settings on first start', async () => {
    h = await setup();
    expect((await h.api('GET', '/api/settings')).json()).toMatchObject({
      balanceStartDate: '2026-12-09',
      balanceStartMinutes: 0,
      reminderAfterMinutes: 600,
      reminderAtTime: '19:00',
    });
  });
});

describe('loadConfig', () => {
  it('has safe defaults', () => {
    expect(loadConfig({})).toMatchObject({
      databasePath: './data/wtt.sqlite',
      backupDir: null,
      webDir: null,
      port: 3000,
      host: '127.0.0.1',
      trustProxy: false,
      cookieSecure: true,
    });
  });

  it('reads the environment', () => {
    const config = loadConfig({
      DATABASE_PATH: '/data/wtt.sqlite',
      BACKUP_DIR: '/backup',
      WEB_DIR: '/app/apps/web/dist',
      PORT: '8080',
      HOST: '0.0.0.0',
      TRUST_PROXY: 'true',
      COOKIE_SECURE: 'false',
    });
    expect(config).toMatchObject({
      backupDir: '/backup',
      webDir: '/app/apps/web/dist',
      port: 8080,
      trustProxy: true,
      cookieSecure: false,
    });
    expect(loadConfig({ TRUST_PROXY: '172.16.0.0/12' }).trustProxy).toBe('172.16.0.0/12');
    const hops = loadConfig({ TRUST_PROXY: '1' }).trustProxy as (a: string, i: number) => boolean;
    expect([hops('x', 0), hops('x', 1)]).toEqual([true, false]);
  });
});
