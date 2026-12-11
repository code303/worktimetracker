import { berlinLocalToUtc as at, type Entry } from '@wtt/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { setup, type Harness } from '../test/setup';

let h: Harness;
afterEach(async () => h.close());

const D = '2026-12-09';
const list = async (from = D, to = D) =>
  (await h.api('GET', `/api/entries?from=${from}&to=${to}`)).json<Entry[]>();
const create = (
  start: string,
  end: string | null,
  extra: Record<string, unknown> = {},
  query = '',
) =>
  h.api('POST', `/api/entries${query}`, {
    start: at(D, start),
    end: end === null ? null : at(D, end),
    category: 'arbeit',
    title: 'Aufgabe',
    ...extra,
  });

describe('live start and stop (UC-01, UC-02)', () => {
  it('starts an entry at the current minute', async () => {
    h = await setup();
    h.clock.set('2026-12-09T09:00:42.123Z');
    const response = await h.api('POST', '/api/entries/start', {
      category: 'arbeit',
      title: 'PROJ-1 Login',
      jiraId: ' PROJ-1 ',
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({
      entry: {
        start: '2026-12-09T09:00:00.000Z',
        end: null,
        title: 'PROJ-1 Login',
        jiraId: 'PROJ-1',
      },
      adjustments: [],
    });
  });

  it('stops the running entry seamlessly when a new one starts', async () => {
    h = await setup();
    const first = (await h.api('POST', '/api/entries/start', { category: 'arbeit' })).json<{
      entry: Entry;
    }>();
    h.clock.advance(30);
    const second = await h.api('POST', '/api/entries/start', {
      category: 'meeting',
      title: 'Daily',
    });
    expect(second.json()).toMatchObject({ adjustments: [{ id: first.entry.id, kind: 'stopped' }] });
    expect((await list()).map((e) => [e.category, e.start, e.end])).toEqual([
      ['arbeit', '2026-12-09T09:00:00.000Z', '2026-12-09T09:30:00.000Z'],
      ['meeting', '2026-12-09T09:30:00.000Z', null],
    ]);
  });

  it('replaces an entry started in the same minute', async () => {
    h = await setup();
    await h.api('POST', '/api/entries/start', { category: 'arbeit' });
    const second = await h.api('POST', '/api/entries/start', { category: 'pause' });
    expect(second.json()).toMatchObject({ adjustments: [{ kind: 'removed' }] });
    expect((await list()).map((e) => e.category)).toEqual(['pause']);
  });

  it('does not silently change finished entries in the way', async () => {
    h = await setup(); // 10:00
    await create('11:00', '12:00');
    const response = await h.api('POST', '/api/entries/start', { category: 'arbeit' });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: 'overlap' } });
  });

  it('reports the running entry, also from an earlier day', async () => {
    h = await setup();
    expect((await h.api('GET', '/api/entries/running')).json()).toEqual({ entry: null });
    await h.api('POST', '/api/entries/start', { category: 'meeting', title: 'Nachtschicht' });
    h.clock.advance(24 * 60);
    expect((await h.api('GET', '/api/entries/running')).json()).toMatchObject({
      entry: { title: 'Nachtschicht', end: null },
    });
  });

  it('stops the running entry', async () => {
    h = await setup();
    await h.api('POST', '/api/entries/start', { category: 'arbeit' });
    h.clock.advance(90);
    const stopped = await h.api('POST', '/api/entries/stop');
    expect(stopped.json()).toMatchObject({ entry: { end: '2026-12-09T10:30:00.000Z' } });
    const again = await h.api('POST', '/api/entries/stop');
    expect(again.statusCode).toBe(409);
    expect(again.json()).toMatchObject({ error: { code: 'not_running' } });
  });

  it('removes an entry stopped in the minute it started', async () => {
    h = await setup();
    await h.api('POST', '/api/entries/start', { category: 'arbeit' });
    const stopped = await h.api('POST', '/api/entries/stop');
    expect(stopped.json<{ entry: Entry }>().entry.deletedAt).not.toBeNull();
    expect(await list()).toEqual([]);
  });
});

describe('manual entries (UC-04, UC-05)', () => {
  it('creates an entry with a client id', async () => {
    h = await setup();
    const id = '6f1c2a40-1d2e-4c3b-9a8f-0123456789ab';
    const response = await create('08:00', '09:30', { id, jiraId: 'PROJ-9' });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toMatchObject({ entry: { id, jiraId: 'PROJ-9' } });
    expect((await create('10:00', '11:00', { id })).statusCode).toBe(409);
  });

  it('validates input', async () => {
    h = await setup();
    const reversed = await create('10:00', '09:00');
    expect(reversed.statusCode).toBe(400);
    expect(reversed.json()).toMatchObject({ error: { code: 'invalid_input' } });
    expect((await create('08:00', '09:00', { category: 'urlaub' })).statusCode).toBe(400);
    expect((await h.api('GET', '/api/entries?from=2026-12-09&to=2026-12-01')).statusCode).toBe(400);
  });

  it('rejects an overlap with a proposal, and applies it after confirmation', async () => {
    h = await setup();
    const work = (await create('08:00', '16:00')).json<{ entry: Entry }>();
    const pause = { category: 'pause', title: 'Mittag' };
    const rejected = await create('12:00', '12:30', pause);
    expect(rejected.statusCode).toBe(409);
    expect(rejected.json()).toMatchObject({
      error: {
        code: 'overlap',
        conflicts: [{ id: work.entry.id }],
        proposal: { adjustments: [{ id: work.entry.id, kind: 'split' }] },
      },
    });
    expect(await list()).toHaveLength(1);

    const accepted = await create('12:00', '12:30', pause, '?resolve=true');
    expect(accepted.statusCode).toBe(201);
    expect((await list()).map((e) => [e.category, e.start, e.end])).toEqual([
      ['arbeit', at(D, '08:00'), at(D, '12:00')],
      ['pause', at(D, '12:00'), at(D, '12:30')],
      ['arbeit', at(D, '12:30'), at(D, '16:00')],
    ]);
  });

  it('edits an entry with the same overlap rules', async () => {
    h = await setup();
    const a = (await create('08:00', '09:00')).json<{ entry: Entry }>().entry;
    await create('09:00', '10:00');
    const body = { start: a.start, end: at(D, '09:30'), category: 'arbeit', title: 'Länger' };
    const rejected = await h.api('PUT', `/api/entries/${a.id}`, body);
    expect(rejected.statusCode).toBe(409);
    const accepted = await h.api('PUT', `/api/entries/${a.id}?resolve=true`, body);
    expect(accepted.statusCode).toBe(200);
    expect((await list()).map((e) => [e.title, e.end])).toEqual([
      ['Länger', at(D, '09:30')],
      ['Aufgabe', at(D, '10:00')],
    ]);
    const missing = await h.api('PUT', '/api/entries/6f1c2a40-1d2e-4c3b-9a8f-0123456789ab', body);
    expect(missing.statusCode).toBe(404);
  });

  it('deletes softly', async () => {
    h = await setup();
    const a = (await create('08:00', '09:00')).json<{ entry: Entry }>().entry;
    expect((await h.api('DELETE', `/api/entries/${a.id}`)).statusCode).toBe(204);
    expect(await list()).toEqual([]);
    expect((await h.api('DELETE', `/api/entries/${a.id}`)).statusCode).toBe(404);
    expect((await h.api('DELETE', '/api/entries/keine-uuid')).statusCode).toBe(400);
  });
});

describe('listing', () => {
  it('assigns entries to their Berlin start day', async () => {
    h = await setup();
    await create('23:30', null, { end: at('2026-12-10', '01:00'), title: 'Nachts' });
    const inside = await h.api('POST', '/api/entries', {
      start: at('2026-12-10', '00:10'),
      end: at('2026-12-10', '00:20'),
      category: 'arbeit',
    });
    expect(inside.statusCode).toBe(409); // lies within the night entry
    await h.api('POST', '/api/entries', {
      start: at('2026-12-10', '01:00'),
      end: at('2026-12-10', '02:00'),
      category: 'arbeit',
      title: 'Danach',
    });
    expect((await list('2026-12-09', '2026-12-09')).map((e) => e.title)).toEqual(['Nachts']);
    expect((await list('2026-12-10', '2026-12-10')).map((e) => e.title)).toEqual(['Danach']);
  });

  it('suggests recently used titles per category', async () => {
    h = await setup();
    await create('08:00', '09:00', { title: 'PROJ-1 Login', jiraId: 'PROJ-1' });
    await create('09:00', '10:00', { title: 'PROJ-2 Export', jiraId: 'PROJ-2' });
    await create('10:00', '11:00', { title: 'Daily', category: 'meeting' });
    const response = await h.api('GET', '/api/entries/recent?category=arbeit');
    expect(response.json()).toEqual([
      { title: 'PROJ-2 Export', jiraId: 'PROJ-2' },
      { title: 'PROJ-1 Login', jiraId: 'PROJ-1' },
    ]);
  });
});
