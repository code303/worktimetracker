import {
  berlinLocalToUtc as at,
  syncResponseSchema,
  type Entry,
  type SyncChanges,
  type SyncResponse,
} from '@wtt/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { setup, type Harness } from '../test/setup';

let h: Harness;
afterEach(async () => h.close());

const D = '2026-12-09';
const EMPTY: SyncChanges = { entries: [], absences: [], targetHours: [], settings: null };

async function sync(since: number, changes: Partial<SyncChanges> = {}): Promise<SyncResponse> {
  const response = await h.api('POST', '/api/sync', { since, changes: { ...EMPTY, ...changes } });
  expect(response.statusCode).toBe(200);
  return syncResponseSchema.parse(response.json());
}

let n = 0;
function entry(
  from: string,
  to: string | null,
  updatedAt: string,
  extra: Partial<Entry> = {},
): Entry {
  n++;
  return {
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    start: at(D, from),
    end: to === null ? null : at(D, to),
    category: 'arbeit',
    title: `Eintrag ${n}`,
    jiraId: null,
    updatedAt,
    deletedAt: null,
    ...extra,
  };
}

describe('sync (UC-15, UC-16)', () => {
  it('delivers everything on the first sync, then only newer revisions', async () => {
    h = await setup();
    const first = await sync(0);
    expect(first.changes.settings).toMatchObject({ reminderAtTime: '19:00' });
    expect(first.serverTime).toBe('2026-12-09T09:00:00.000Z');
    const second = await sync(first.cursor);
    expect(second.cursor).toBe(first.cursor);
    expect(second.changes).toEqual(EMPTY);
  });

  it('stores uploaded changes and returns them once, idempotently', async () => {
    h = await setup();
    const { cursor } = await sync(0);
    const e = entry('08:00', '09:00', '2026-12-09T08:05:00.000Z');
    const absence = {
      id: '00000000-0000-4000-9000-000000000001',
      date: '2026-12-10',
      type: 'urlaub' as const,
      halfDay: false,
      updatedAt: '2026-12-09T08:05:00.000Z',
      deletedAt: null,
    };
    const target = {
      id: '00000000-0000-4000-9000-000000000002',
      validFrom: '2026-12-14',
      weeklyTargetMinutes: 1800,
      updatedAt: '2026-12-09T08:05:00.000Z',
      deletedAt: null,
    };
    const up = await sync(cursor, { entries: [e], absences: [absence], targetHours: [target] });
    expect(up.changes.entries).toEqual([{ ...e, serverRev: expect.any(Number) as number }]);
    expect(up.changes.absences).toHaveLength(1);
    expect(up.changes.targetHours).toHaveLength(1);
    const again = await sync(up.cursor, {
      entries: [e],
      absences: [absence],
      targetHours: [target],
    });
    expect(again.cursor).toBe(up.cursor);
    expect(again.changes).toEqual(EMPTY);
    const listed = (await h.api('GET', `/api/entries?from=${D}&to=${D}`)).json<Entry[]>();
    expect(listed.map((x) => x.id)).toEqual([e.id]);
  });

  it('brings changes from the web to the app', async () => {
    h = await setup();
    const { cursor } = await sync(0);
    await h.api('POST', '/api/entries', {
      start: at(D, '08:00'),
      end: at(D, '09:00'),
      category: 'meeting',
    });
    const down = await sync(cursor);
    expect(down.changes.entries.map((e) => e.category)).toEqual(['meeting']);
  });

  it('applies last write wins in both directions', async () => {
    h = await setup();
    const original = entry('08:00', '09:00', '2026-12-09T08:00:00.000Z', { title: 'App alt' });
    const { cursor } = await sync(0, { entries: [original] });
    h.clock.set('2026-12-09T08:30:00.000Z');
    await h.api('PUT', `/api/entries/${original.id}`, { ...original, title: 'Web' });

    const older = { ...original, title: 'App älter', updatedAt: '2026-12-09T08:10:00.000Z' };
    const lost = await sync(cursor, { entries: [older] });
    expect(lost.changes.entries.map((e) => e.title)).toEqual(['Web']);

    const newer = { ...original, title: 'App neuer', updatedAt: '2026-12-09T08:45:00.000Z' };
    const won = await sync(lost.cursor, { entries: [newer] });
    expect(won.changes.entries.map((e) => e.title)).toEqual(['App neuer']);
  });

  it('synchronises deletions', async () => {
    h = await setup();
    const e = entry('08:00', '09:00', '2026-12-09T08:00:00.000Z');
    const { cursor } = await sync(0, { entries: [e] });
    await h.api('DELETE', `/api/entries/${e.id}`);
    const down = await sync(cursor);
    expect(down.changes.entries).toMatchObject([
      { id: e.id, deletedAt: '2026-12-09T09:00:00.000Z' },
    ]);
  });

  it('resolves overlaps after the sync and reports the affected entries', async () => {
    h = await setup();
    const { cursor } = await sync(0);
    await h.api('POST', '/api/entries', { start: at(D, '09:00'), end: null, category: 'meeting' }); // web
    const offline = entry('08:00', null, '2026-12-09T07:00:00.000Z'); // app, started earlier
    const pause = entry('08:30', '08:45', '2026-12-09T07:46:00.000Z', { category: 'pause' });
    const result = await sync(cursor, { entries: [offline, pause] });
    expect(result.adjustedEntryIds).toContain(offline.id);
    const listed = (await h.api('GET', `/api/entries?from=${D}&to=${D}`)).json<Entry[]>();
    expect(listed.map((e) => [e.category, e.start, e.end])).toEqual([
      ['arbeit', at(D, '08:00'), at(D, '08:30')],
      ['pause', at(D, '08:30'), at(D, '08:45')],
      ['arbeit', at(D, '08:45'), at(D, '09:00')],
      ['meeting', at(D, '09:00'), null],
    ]);
    const split = listed[2] as Entry;
    expect(result.adjustedEntryIds).toContain(split.id);
    expect(result.changes.entries.map((e) => e.id)).toEqual(
      expect.arrayContaining([offline.id, split.id]),
    );
  });

  describe('with a phone clock running three hours behind', () => {
    it('still delivers late offline changes to other devices (cursor is the server revision)', async () => {
      h = await setup('2026-12-09T09:00:00.000Z');
      const phone = await sync(0);
      const tablet = await sync(0);

      h.clock.set('2026-12-09T10:00:00.000Z');
      await h.api('POST', '/api/entries', {
        start: at(D, '06:00'),
        end: at(D, '07:00'),
        category: 'meeting',
      });
      const tabletAfterWeb = await sync(tablet.cursor);

      // Recorded offline on the phone; its clock says 08:30 UTC although it is 11:30.
      h.clock.set('2026-12-09T11:30:00.000Z');
      const offline = entry('08:00', '09:00', '2026-12-09T08:30:00.000Z');
      const phoneUp = await sync(phone.cursor, { entries: [offline] });
      expect(phoneUp.changes.entries.map((e) => e.category)).toEqual(['meeting', 'arbeit']);
      expect(phoneUp.serverTime).toBe('2026-12-09T11:30:00.000Z'); // lets the app detect the skew

      // The tablet's cursor is newer than the phone's clock, but it still gets the entry.
      const tabletDown = await sync(tabletAfterWeb.cursor);
      expect(tabletDown.changes.entries.map((e) => e.id)).toEqual([offline.id]);
    });

    it('loses a later phone edit against an earlier web edit (accepted in ADR-0007)', async () => {
      h = await setup('2026-12-09T09:00:00.000Z');
      const e = entry('08:00', '09:00', '2026-12-09T09:00:00.000Z', { title: 'Original' });
      const { cursor } = await sync(0, { entries: [e] });
      h.clock.set('2026-12-09T10:00:00.000Z');
      await h.api('PUT', `/api/entries/${e.id}`, { ...e, title: 'Web 10:00' });
      // Edited on the phone at 11:00 real time, stamped 08:00 by its wrong clock.
      h.clock.set('2026-12-09T11:00:00.000Z');
      const phoneEdit = { ...e, title: 'Handy 11:00', updatedAt: '2026-12-09T08:00:00.000Z' };
      const result = await sync(cursor, { entries: [phoneEdit] });
      expect(result.changes.entries.map((x) => x.title)).toEqual(['Web 10:00']);
    });
  });

  it('synchronises settings with last write wins', async () => {
    h = await setup();
    const first = await sync(0);
    const settings = { ...(first.changes.settings as NonNullable<SyncChanges['settings']>) };
    const { serverRev, ...base } = settings as typeof settings & { serverRev: number };
    const stale = await sync(first.cursor, {
      settings: { ...base, reminderAtTime: '17:00', updatedAt: '2026-12-01T00:00:00.000Z' },
    });
    expect(stale.changes.settings).toBeNull();
    const fresh = await sync(first.cursor, {
      settings: { ...base, reminderAtTime: '17:00', updatedAt: '2026-12-09T09:30:00.000Z' },
    });
    expect(fresh.changes.settings).toMatchObject({ reminderAtTime: '17:00' });
  });

  it('rejects invalid changes as a whole', async () => {
    h = await setup();
    const bad = { ...entry('09:00', '08:00', '2026-12-09T08:00:00.000Z') };
    const response = await h.api('POST', '/api/sync', {
      since: 0,
      changes: { ...EMPTY, entries: [bad] },
    });
    expect(response.statusCode).toBe(400);
    expect((await h.api('GET', `/api/entries?from=${D}&to=${D}`)).json()).toEqual([]);
  });
});
