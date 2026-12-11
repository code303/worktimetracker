import { afterEach, describe, expect, it } from 'vitest';
import { createOrResetUser } from '../auth/users';
import { PASSWORD, setup, USER, type Harness } from '../test/setup';

let h: Harness;
afterEach(async () => h.close());

const login = (client: 'web' | 'app', password = PASSWORD, username = USER) =>
  h.app.inject({ method: 'POST', url: '/api/auth/login', payload: { username, password, client } });

function sessionCookie(setCookie: string | string[] | undefined): string {
  const header = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  return (header ?? '').split(';')[0] ?? '';
}

describe('auth', () => {
  it('logs in the web with an httpOnly, SameSite=Strict cookie', async () => {
    h = await setup();
    const response = await login('web');
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ username: USER });
    const header = String(response.headers['set-cookie']);
    expect(header).toMatch(/^wtt_session=/);
    expect(header).toContain('HttpOnly');
    expect(header).toContain('SameSite=Strict');
    expect(header).toContain('Path=/api');
    const me = await h.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { cookie: sessionCookie(response.headers['set-cookie']) },
    });
    expect(me.json()).toEqual({ username: USER });
  });

  it('logs in the app with a bearer token', async () => {
    h = await setup();
    const response = await login('app');
    const { token } = response.json<{ token: string }>();
    expect(token.length).toBeGreaterThan(30);
    expect(response.headers['set-cookie']).toBeUndefined();
    expect((await h.api('GET', '/api/auth/me')).json()).toEqual({ username: USER });
  });

  it('rejects wrong passwords and unknown users alike', async () => {
    h = await setup();
    for (const response of [
      await login('web', 'falsch-falsch'),
      await login('web', PASSWORD, 'mallory'),
    ]) {
      expect(response.statusCode).toBe(401);
      expect(response.json()).toMatchObject({ error: { code: 'invalid_credentials' } });
    }
    expect((await login('web', '')).statusCode).toBe(400);
  });

  it('protects the API', async () => {
    h = await setup();
    const anonymous = await h.app.inject({
      method: 'GET',
      url: '/api/entries?from=2026-12-01&to=2026-12-31',
    });
    expect(anonymous.statusCode).toBe(401);
    const forged = await h.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: 'Bearer erfunden' },
    });
    expect(forged.statusCode).toBe(401);
  });

  it('limits login attempts', async () => {
    h = await setup(); // the harness already used one attempt
    for (let i = 0; i < 9; i++) expect((await login('web', 'falsch-falsch')).statusCode).toBe(401);
    const blocked = await login('web');
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json()).toMatchObject({ error: { code: 'rate_limited' } });
  });

  it('logs out', async () => {
    h = await setup();
    const response = await h.api('POST', '/api/auth/logout');
    expect(response.statusCode).toBe(204);
    expect((await h.api('GET', '/api/auth/me')).statusCode).toBe(401);
  });

  it('lets web sessions expire after 30 days without use, renewing them on use', async () => {
    h = await setup();
    const cookie = sessionCookie((await login('web')).headers['set-cookie']);
    const me = () => h.app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    h.clock.advance(20 * 24 * 60);
    const renewed = await me();
    expect(renewed.statusCode).toBe(200);
    expect(String(renewed.headers['set-cookie'])).toMatch(/^wtt_session=/);
    h.clock.advance(20 * 24 * 60);
    expect((await me()).statusCode).toBe(200);
    h.clock.advance(31 * 24 * 60);
    expect((await me()).statusCode).toBe(401);
  });

  it('keeps app sessions until logout', async () => {
    h = await setup();
    h.clock.advance(400 * 24 * 60);
    expect((await h.api('GET', '/api/auth/me')).statusCode).toBe(200);
  });

  it('ends all sessions when the password is reset', async () => {
    h = await setup();
    expect(await createOrResetUser(h.db, USER, 'neues-passwort')).toBe('updated');
    expect((await h.api('GET', '/api/auth/me')).statusCode).toBe(401);
    expect((await login('app', 'neues-passwort')).statusCode).toBe(200);
  });

  it('validates new users', async () => {
    h = await setup();
    await expect(createOrResetUser(h.db, ' ', 'lang-genug-passwort')).rejects.toThrow(
      'Benutzername',
    );
    await expect(createOrResetUser(h.db, USER, 'kurz')).rejects.toThrow('mindestens 10');
  });
});
