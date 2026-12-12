import { describe, expect, it } from 'vitest';
import {
  resolveOverlaps,
  syncRequestSchema,
  type Absence,
  type Entry,
  type Settings,
  type SyncRequest,
  type SyncResponse,
  type TargetHours,
} from '@wtt/shared';
import { at, setup, uuid } from '../test/harness';
import { ApiError, createApi, normalizeBaseUrl, type Api, type FetchFn } from './api';
import { syncOnce } from './sync';

type Row<T> = T & { serverRev: number };

/** A small stand-in for POST /api/sync: last write wins, then overlap resolution (ADR-0018). */
class FakeServer {
  rev = 0;
  entries = new Map<string, Row<Entry>>();
  absences = new Map<string, Row<Absence>>();
  targets = new Map<string, Row<TargetHours>>();
  settings: Row<Settings> | null = null;
  requests: SyncRequest[] = [];
  serverTime = at('2026-12-09', '08:00');
  /** Called while the request is "in flight", before the response is returned. */
  during?: () => void;

  private save<T extends { id: string; updatedAt: string }>(map: Map<string, Row<T>>, row: T) {
    const stored = map.get(row.id);
    if (stored && Date.parse(stored.updatedAt) >= Date.parse(row.updatedAt)) return;
    map.set(row.id, { ...row, serverRev: ++this.rev });
  }

  /** A change made in the web interface. */
  webEntry(entry: Entry) {
    this.entries.set(entry.id, { ...entry, serverRev: ++this.rev });
  }

  api(): Api {
    return {
      login: async () => ({ username: 'toni', token: 't' }),
      logout: async () => undefined,
      exportCsv: async () => '',
      sync: async (raw) => {
        const request = syncRequestSchema.parse(raw);
        this.requests.push(request);
        this.during?.();
        for (const e of request.changes.entries) this.save(this.entries, e);
        for (const a of request.changes.absences) this.save(this.absences, a);
        for (const t of request.changes.targetHours) this.save(this.targets, t);
        const s = request.changes.settings;
        if (s && (!this.settings || Date.parse(this.settings.updatedAt) < Date.parse(s.updatedAt)))
          this.settings = { ...s, serverRev: ++this.rev };

        const active = [...this.entries.values()].filter((e) => e.deletedAt === null);
        const resolved = resolveOverlaps(active, { now: this.serverTime, newId: uuid });
        for (const e of resolved.changed) this.entries.set(e.id, { ...e, serverRev: ++this.rev });
        const since = request.since;
        const newer = <T extends { serverRev: number }>(m: Map<string, T>) =>
          [...m.values()].filter((r) => r.serverRev > since);
        const response: SyncResponse = {
          cursor: this.rev,
          serverTime: this.serverTime,
          changes: {
            entries: newer(this.entries),
            absences: newer(this.absences),
            targetHours: newer(this.targets),
            settings: this.settings && this.settings.serverRev > since ? this.settings : null,
          },
          adjustedEntryIds: resolved.adjustments.flatMap((a) =>
            a.splitId ? [a.id, a.splitId] : [a.id],
          ),
        };
        return response;
      },
    };
  }
}

const work = { category: 'arbeit' as const, title: 'Doku', jiraId: null };

describe('syncOnce', () => {
  it('uploads dirty records, starts with cursor 0 and marks them clean (UC-15, UC-16)', async () => {
    const { store, now } = setup();
    const server = new FakeServer();
    store.start(work);
    store.setAbsence('2026-12-10', 'urlaub', false);
    expect(store.pendingCount()).toBe(2);

    const result = await syncOnce(store, server.api(), now);
    expect(result).toEqual({ ok: true, adjusted: [], clockSkewMinutes: 0 });
    expect(server.requests[0]?.since).toBe(0);
    expect(server.entries.size).toBe(1);
    expect(store.pendingCount()).toBe(0);
    expect(store.cursor()).toBe(server.rev);
    expect(store.meta('lastSync')).toBe(now().toISOString());

    await syncOnce(store, server.api(), now);
    expect(server.requests[1]).toMatchObject({ since: server.rev, changes: { entries: [] } });
  });

  it('takes over changes from the web, settings and target hours included', async () => {
    const { store, now } = setup();
    const server = new FakeServer();
    const webEntry: Entry = {
      id: uuid(),
      start: at('2026-12-08', '09:00'),
      end: at('2026-12-08', '17:00'),
      ...work,
      updatedAt: at('2026-12-08', '17:00'),
      deletedAt: null,
    };
    server.webEntry(webEntry);
    server.settings = {
      balanceStartDate: '2026-12-01',
      balanceStartMinutes: -90,
      reminderAfterMinutes: 60,
      reminderAtTime: '18:00',
      updatedAt: at('2026-12-01', '08:00'),
      serverRev: ++server.rev,
    };
    const target: TargetHours = {
      id: uuid(),
      validFrom: '2026-12-07',
      weeklyTargetMinutes: 2310,
      updatedAt: at('2026-12-01', '08:00'),
      deletedAt: null,
    };
    server.targets.set(target.id, { ...target, serverRev: ++server.rev });

    await syncOnce(store, server.api(), now);
    expect(store.entries()).toEqual([webEntry]);
    expect(store.settings()).toMatchObject({ balanceStartMinutes: -90, reminderAtTime: '18:00' });
    expect(store.targets()).toEqual([target]);
    expect(store.pendingCount()).toBe(0);

    // A deletion in the web arrives as well.
    server.webEntry({
      ...webEntry,
      deletedAt: at('2026-12-09', '07:00'),
      updatedAt: at('2026-12-09', '07:00'),
    });
    await syncOnce(store, server.api(), now);
    expect(store.entries()).toEqual([]);
  });

  it('keeps a change made while the request was in flight (dirty and newer)', async () => {
    const { store, now, setClock } = setup();
    const server = new FakeServer();
    const entry = store.start(work);
    server.during = () => {
      setClock('2026-12-09', '09:00');
      store.stop();
    };
    await syncOnce(store, server.api(), now);
    expect(store.entry(entry.id)?.end).toBe(at('2026-12-09', '09:00'));
    expect(store.pendingCount()).toBe(1);

    server.during = undefined;
    await syncOnce(store, server.api(), now);
    expect(store.pendingCount()).toBe(0);
    expect(server.entries.get(entry.id)?.end).toBe(at('2026-12-09', '09:00'));
  });

  it('applies last write wins in both directions', async () => {
    const { store, now, setClock } = setup();
    const server = new FakeServer();
    const entry = store.start(work);
    setClock('2026-12-09', '10:00');
    store.stop();
    await syncOnce(store, server.api(), now);

    // Web edits later than the app: the web wins.
    server.webEntry({
      ...entry,
      end: at('2026-12-09', '11:00'),
      updatedAt: at('2026-12-09', '10:30'),
    });
    // App edits locally, but earlier than the web edit.
    setClock('2026-12-09', '10:15');
    store.save({ ...entry, end: at('2026-12-09', '09:30') }, { id: entry.id, resolve: false });
    setClock('2026-12-09', '10:45');
    await syncOnce(store, server.api(), now);
    expect(store.entry(entry.id)?.end).toBe(at('2026-12-09', '11:00'));
    expect(store.pendingCount()).toBe(0);

    // App edits after the web: the app wins on the server.
    store.save({ ...entry, end: at('2026-12-09', '12:00') }, { id: entry.id, resolve: false });
    await syncOnce(store, server.api(), now);
    expect(server.entries.get(entry.id)?.end).toBe(at('2026-12-09', '12:00'));
    expect(store.entry(entry.id)?.end).toBe(at('2026-12-09', '12:00'));
  });

  it('reports entries the server adjusted while resolving overlaps (UC-16.6)', async () => {
    const { store, now } = setup();
    const server = new FakeServer();
    server.serverTime = at('2026-12-09', '08:01');
    store.save(
      { start: at('2026-12-09', '08:00'), end: at('2026-12-09', '16:00'), ...work },
      { resolve: false },
    );
    server.webEntry({
      id: uuid(),
      start: at('2026-12-09', '12:00'),
      end: at('2026-12-09', '12:30'),
      category: 'pause',
      title: '',
      jiraId: null,
      updatedAt: at('2026-12-09', '07:00'),
      deletedAt: null,
    });
    const result = await syncOnce(store, server.api(), now);
    expect(result.ok && result.adjusted.map((e) => [e.start, e.end])).toEqual([
      [at('2026-12-09', '08:00'), at('2026-12-09', '12:00')],
      [at('2026-12-09', '12:30'), at('2026-12-09', '16:00')],
    ]);
    expect(result.ok && result.clockSkewMinutes).toBe(1);
    expect(store.entries()).toHaveLength(3);
    expect(store.pendingCount()).toBe(0);
  });

  it('is idempotent when receiving its own changes again', async () => {
    const { store, now } = setup();
    const server = new FakeServer();
    store.start(work);
    await syncOnce(store, server.api(), now);
    const before = store.entries();
    store.setMeta('cursor', '0');
    await syncOnce(store, server.api(), now);
    expect(store.entries()).toEqual(before);
    expect(store.pendingCount()).toBe(0);
  });

  it('keeps everything dirty when offline or logged out', async () => {
    const { store, now } = setup();
    store.start(work);
    for (const kind of ['offline', 'unauthorized'] as const) {
      const api: Api = {
        ...new FakeServer().api(),
        sync: async () => {
          throw new ApiError(kind, 'x');
        },
      };
      const result = await syncOnce(store, api, now);
      expect(result).toMatchObject({ ok: false, error: { kind } });
      expect(store.pendingCount()).toBe(1);
      expect(store.cursor()).toBe(0);
    }
    const broken: Api = {
      ...new FakeServer().api(),
      sync: async () => {
        throw new TypeError('bug');
      },
    };
    await expect(syncOnce(store, broken, now)).rejects.toThrow(TypeError);
  });
});

describe('createApi', () => {
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

  it('logs in as app and sends the bearer token', async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fetchFn: FetchFn = async (url, init) => {
      calls.push([url, init]);
      if (url.endsWith('/api/auth/login')) return json(200, { username: 'toni', token: 'abc' });
      if (url.includes('/api/export.csv')) return new Response('a;b');
      return new Response(null, { status: 204 });
    };
    let token: string | null = null;
    const api = createApi(() => ({ baseUrl: 'https://wtt.example', token }), fetchFn);
    expect(await api.login('toni', 'pw')).toEqual({ username: 'toni', token: 'abc' });
    expect(JSON.parse(calls[0]?.[1]?.body as string)).toEqual({
      username: 'toni',
      password: 'pw',
      client: 'app',
    });
    token = 'abc';
    expect(await api.exportCsv('2026-12-01', '2026-12-31')).toBe('a;b');
    expect(calls[1]?.[0]).toBe('https://wtt.example/api/export.csv?from=2026-12-01&to=2026-12-31');
    expect((calls[1]?.[1]?.headers as Record<string, string>).authorization).toBe('Bearer abc');
    await api.logout();
    expect(calls[2]?.[1]?.method).toBe('POST');
  });

  it('turns failures into ApiError kinds with German messages', async () => {
    const conn = () => ({ baseUrl: 'https://wtt.example', token: 't' });
    const fail = (fetchFn: FetchFn) => createApi(conn, fetchFn);
    const syncReq = {
      since: 0,
      changes: { entries: [], absences: [], targetHours: [], settings: null },
    };

    await expect(
      fail(async () => {
        throw new TypeError('Network request failed');
      }).sync(syncReq),
    ).rejects.toMatchObject({ kind: 'offline', message: 'Keine Verbindung zum Server' });
    await expect(
      fail(async () => json(401, { error: { message: 'Nicht angemeldet' } })).sync(syncReq),
    ).rejects.toMatchObject({ kind: 'unauthorized', message: 'Bitte neu anmelden' });
    await expect(
      fail(async () =>
        json(401, { error: { message: 'Benutzername oder Passwort falsch' } }),
      ).login('toni', 'x'),
    ).rejects.toMatchObject({ kind: 'unauthorized', message: 'Benutzername oder Passwort falsch' });
    await expect(
      fail(async () => new Response('oops', { status: 502 })).sync(syncReq),
    ).rejects.toMatchObject({ kind: 'server', status: 502, message: 'Serverfehler (502)' });
    await expect(fail(async () => json(200, { nope: true })).sync(syncReq)).rejects.toMatchObject({
      kind: 'server',
      message: 'Unerwartete Antwort vom Server',
    });
  });

  it('aborts after the timeout', async () => {
    const api = createApi(
      () => ({ baseUrl: 'https://wtt.example', token: null }),
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
        }),
      10,
    );
    await expect(api.logout()).rejects.toMatchObject({ kind: 'offline' });
  });
});

describe('normalizeBaseUrl', () => {
  it('accepts https, and http only in debug builds', () => {
    expect(normalizeBaseUrl(' https://wtt.example.org/ ', false)).toBe('https://wtt.example.org');
    expect(normalizeBaseUrl('http://10.0.2.2:3000', false)).toBeNull();
    expect(normalizeBaseUrl('http://10.0.2.2:3000', true)).toBe('http://10.0.2.2:3000');
    expect(normalizeBaseUrl('wtt.example.org', true)).toBeNull();
  });
});
