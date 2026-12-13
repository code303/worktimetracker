import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { findMigrationsFolder, openDatabase, type Db } from './db/client';

let dir: string;
let db: Db;
let app: FastifyInstance | undefined;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'wtt-web-'));
  db = openDatabase(':memory:');
});

afterEach(async () => {
  await app?.close();
  app = undefined;
  db.$client.close();
  rmSync(dir, { recursive: true, force: true });
});

function writeBuild(): void {
  mkdirSync(join(dir, 'assets'));
  writeFileSync(join(dir, 'index.html'), '<!doctype html><title>WorkTimeTracker</title>');
  writeFileSync(join(dir, 'assets', 'index-abc123.js'), 'console.log(1);');
  writeFileSync(join(dir, '.env'), 'SECRET=1');
}

describe('web build', () => {
  it('serves index.html without a session and never caches it', async () => {
    writeBuild();
    app = await buildApp({ db, webDir: dir, cookieSecure: false });
    const response = await app.inject({ method: 'GET', url: '/' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toMatch(/^text\/html/);
    expect(response.headers['cache-control']).toBe('no-cache');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.body).toContain('WorkTimeTracker');
  });

  it('caches hashed assets for a year', async () => {
    writeBuild();
    app = await buildApp({ db, webDir: dir, cookieSecure: false });
    const response = await app.inject({ method: 'GET', url: '/assets/index-abc123.js' });
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('keeps the API protected and serves nothing outside the build', async () => {
    writeBuild();
    app = await buildApp({ db, webDir: dir, cookieSecure: false });
    expect((await app.inject({ method: 'GET', url: '/api/settings' })).statusCode).toBe(401);
    // Unknown paths fall through to the API's not-found handling, which asks for a session first.
    for (const url of ['/.env', '/fehlt.js', '/assets/../../etc/passwd', '/assets/../.env']) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode, url).toBeGreaterThanOrEqual(400);
      expect(response.body, url).not.toContain('SECRET');
    }
  });

  it('refuses a directory without index.html', async () => {
    await expect(buildApp({ db, webDir: dir })).rejects.toThrow('index.html');
  });

  it('serves no frontend without a web directory', async () => {
    app = await buildApp({ db, cookieSecure: false });
    expect((await app.inject({ method: 'GET', url: '/' })).statusCode).toBeGreaterThanOrEqual(400);
  });
});

describe('findMigrationsFolder', () => {
  it('finds drizzle/ above the module, as in src/db and in dist/', () => {
    mkdirSync(join(dir, 'drizzle', 'meta'), { recursive: true });
    writeFileSync(join(dir, 'drizzle', 'meta', '_journal.json'), '{}');
    mkdirSync(join(dir, 'dist'));
    const moduleUrl = pathToFileURL(join(dir, 'dist', 'server.js')).href;
    expect(findMigrationsFolder(moduleUrl)).toBe(join(dir, 'drizzle'));
  });

  it('fails clearly when there is none', () => {
    const moduleUrl = pathToFileURL(join(dir, 'server.js')).href;
    expect(() => findMigrationsFolder(moduleUrl)).toThrow('drizzle');
  });
});
