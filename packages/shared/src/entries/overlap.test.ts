import { describe, expect, it } from 'vitest';
import { at, entry, uuid } from '../test-utils';
import type { Entry } from '../schemas/entry';
import {
  findOverlaps,
  makeRoomFor,
  overlaps,
  resolveOverlaps,
  type ResolveOptions,
} from './overlap';

const D = '2026-12-09';
const NOW = '2026-12-09T20:00:00.000Z';

function options(): ResolveOptions & { ids: string[] } {
  const ids: string[] = [];
  return {
    now: NOW,
    newId: () => {
      const id = uuid();
      ids.push(id);
      return id;
    },
    ids,
  };
}

/** Active entries as [start, end] in Berlin time, sorted. */
function spans(entries: Entry[]): [string, string | null][] {
  const hm = (iso: string): string =>
    new Date(iso).toLocaleTimeString('de-DE', {
      timeZone: 'Europe/Berlin',
      hour: '2-digit',
      minute: '2-digit',
    });
  return entries
    .filter((e) => e.deletedAt === null)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
    .map((e) => [hm(e.start), e.end === null ? null : hm(e.end)]);
}

describe('overlaps', () => {
  it('treats touching entries as not overlapping', () => {
    expect(overlaps(entry(D, '08:00', '09:00'), entry(D, '09:00', '10:00'))).toBe(false);
    expect(overlaps(entry(D, '08:00', '09:01'), entry(D, '09:00', '10:00'))).toBe(true);
  });

  it('treats a running entry as open-ended', () => {
    expect(overlaps(entry(D, '08:00', null), entry(D, '15:00', '16:00'))).toBe(true);
    expect(overlaps(entry(D, '08:00', null), entry(D, '07:00', '08:00'))).toBe(false);
  });
});

describe('findOverlaps', () => {
  it('lists active overlapping entries except the candidate itself', () => {
    const a = entry(D, '08:00', '10:00');
    const b = entry(D, '10:00', '12:00');
    const deleted = entry(D, '09:00', '11:00', { deletedAt: NOW });
    const candidate = entry(D, '09:30', '10:30');
    expect(findOverlaps(candidate, [a, b, deleted])).toEqual([a, b]);
    expect(findOverlaps({ ...a, end: at(D, '11:00') }, [a, b])).toEqual([b]);
  });
});

describe('resolveOverlaps (sync, ADR-0015)', () => {
  it('changes nothing without overlaps', () => {
    const list = [entry(D, '08:00', '09:00'), entry(D, '09:00', '10:00')];
    const result = resolveOverlaps(list, options());
    expect(result.changed).toEqual([]);
    expect(result.adjustments).toEqual([]);
    expect(result.entries).toEqual(list);
  });

  it('stops the earlier of two running entries when the later starts', () => {
    const early = entry(D, '08:00', null);
    const late = entry(D, '09:00', null);
    const result = resolveOverlaps([late, early], options());
    expect(spans(result.entries)).toEqual([
      ['08:00', '09:00'],
      ['09:00', null],
    ]);
    expect(result.adjustments).toEqual([{ id: early.id, kind: 'stopped' }]);
    expect(result.changed).toEqual([{ ...early, end: late.start, updatedAt: NOW }]);
  });

  it('trims the earlier of two partly overlapping entries', () => {
    const early = entry(D, '08:00', '10:00');
    const late = entry(D, '09:00', '11:00');
    const result = resolveOverlaps([early, late], options());
    expect(spans(result.entries)).toEqual([
      ['08:00', '09:00'],
      ['09:00', '11:00'],
    ]);
    expect(result.adjustments).toEqual([{ id: early.id, kind: 'trimmed' }]);
  });

  it('trims an earlier finished entry that a later running entry overlaps', () => {
    const result = resolveOverlaps(
      [entry(D, '08:00', '10:00'), entry(D, '09:00', null)],
      options(),
    );
    expect(spans(result.entries)).toEqual([
      ['08:00', '09:00'],
      ['09:00', null],
    ]);
  });

  it('splits the outer entry, keeping category, title and Jira ID', () => {
    const outer = entry(D, '08:00', '12:00', { title: 'PROJ-1 Umbau', jiraId: 'PROJ-1' });
    const inner = entry(D, '10:00', '10:30', { category: 'pause' });
    const opts = options();
    const result = resolveOverlaps([outer, inner], opts);
    expect(spans(result.entries)).toEqual([
      ['08:00', '10:00'],
      ['10:00', '10:30'],
      ['10:30', '12:00'],
    ]);
    expect(result.adjustments).toEqual([{ id: outer.id, kind: 'split', splitId: opts.ids[0] }]);
    const rear = result.entries.find((e) => e.id === opts.ids[0]);
    expect(rear).toMatchObject({
      category: 'arbeit',
      title: 'PROJ-1 Umbau',
      jiraId: 'PROJ-1',
      updatedAt: NOW,
    });
    expect(result.changed.map((e) => e.id)).toEqual([outer.id, opts.ids[0]]);
  });

  it('splits a running entry around a finished one; the rear part keeps running', () => {
    const running = entry(D, '08:00', null);
    const result = resolveOverlaps(
      [running, entry(D, '12:00', '12:30', { category: 'pause' })],
      options(),
    );
    expect(spans(result.entries)).toEqual([
      ['08:00', '12:00'],
      ['12:00', '12:30'],
      ['12:30', null],
    ]);
  });

  describe('with equal start, the entry saved last counts as the later one', () => {
    it('removes the older entry when the newer one is as long or longer', () => {
      const older = entry(D, '08:00', '09:00', { updatedAt: '2026-12-09T07:00:00.000Z' });
      const newer = entry(D, '08:00', '10:00', { updatedAt: '2026-12-09T08:00:00.000Z' });
      const result = resolveOverlaps([newer, older], options());
      expect(spans(result.entries)).toEqual([['08:00', '10:00']]);
      expect(result.adjustments).toEqual([{ id: older.id, kind: 'removed' }]);
      expect(result.entries.find((e) => e.id === older.id)?.deletedAt).toBe(NOW);
    });

    it('moves the older entry behind the newer one instead of splitting off an empty part', () => {
      const older = entry(D, '08:00', '12:00', { updatedAt: '2026-12-09T07:00:00.000Z' });
      const newer = entry(D, '08:00', '09:00', { updatedAt: '2026-12-09T08:00:00.000Z' });
      const opts = options();
      const result = resolveOverlaps([older, newer], opts);
      expect(spans(result.entries)).toEqual([
        ['08:00', '09:00'],
        ['09:00', '12:00'],
      ]);
      expect(result.adjustments).toEqual([{ id: older.id, kind: 'trimmed' }]);
      expect(opts.ids).toEqual([]);
    });

    it('removes the older of two running entries', () => {
      const older = entry(D, '08:00', null, { updatedAt: '2026-12-09T07:00:00.000Z' });
      const newer = entry(D, '08:00', null, { updatedAt: '2026-12-09T08:00:00.000Z' });
      const result = resolveOverlaps([older, newer], options());
      expect(spans(result.entries)).toEqual([['08:00', null]]);
      expect(result.entries.find((e) => e.id === newer.id)?.deletedAt).toBeNull();
    });

    it('decides by id when even updatedAt is equal', () => {
      const a = entry(D, '08:00', '09:00', { id: uuid(901) });
      const b = entry(D, '08:00', '09:00', { id: uuid(902) });
      const result = resolveOverlaps([b, a], options());
      expect(result.adjustments).toEqual([{ id: a.id, kind: 'removed' }]);
    });
  });

  it('resolves chains until nothing overlaps', () => {
    const list = [
      entry(D, '08:00', null),
      entry(D, '09:00', '11:00'),
      entry(D, '10:00', '10:30'),
      entry(D, '13:00', null),
      entry(D, '12:00', '12:15'),
    ];
    const result = resolveOverlaps(list, options());
    expect(spans(result.entries)).toEqual([
      ['08:00', '09:00'],
      ['09:00', '10:00'],
      ['10:00', '10:30'],
      ['10:30', '11:00'],
      ['11:00', '12:00'],
      ['12:00', '12:15'],
      ['12:15', '13:00'],
      ['13:00', null],
    ]);
    const active = result.entries.filter((e) => e.deletedAt === null);
    for (const e of active) expect(findOverlaps(e, active)).toEqual([]);
  });

  it('leaves deleted entries alone', () => {
    const deleted = entry(D, '08:00', '12:00', { deletedAt: NOW });
    const result = resolveOverlaps([deleted, entry(D, '09:00', '10:00')], options());
    expect(result.changed).toEqual([]);
  });
});

describe('makeRoomFor (UC-04, UC-05)', () => {
  it('trims an existing entry even if it started earlier', () => {
    const existing = entry(D, '08:00', '10:00');
    const candidate = entry(D, '09:00', '09:30', { updatedAt: NOW });
    const result = makeRoomFor(
      { ...candidate, start: at(D, '09:00'), end: at(D, '11:00') },
      [existing],
      options(),
    );
    expect(spans(result.entries)).toEqual([
      ['08:00', '09:00'],
      ['09:00', '11:00'],
    ]);
    expect(result.changed.map((e) => e.id)).toEqual([candidate.id, existing.id]);
  });

  it('moves the start of an existing entry that begins inside the candidate', () => {
    const existing = entry(D, '09:00', '12:00');
    const result = makeRoomFor(entry(D, '08:00', '10:00'), [existing], options());
    expect(spans(result.entries)).toEqual([
      ['08:00', '10:00'],
      ['10:00', '12:00'],
    ]);
    expect(result.adjustments).toEqual([{ id: existing.id, kind: 'trimmed' }]);
  });

  it('splits a work entry for a break added later', () => {
    const work = entry(D, '08:00', '16:00');
    const result = makeRoomFor(
      entry(D, '12:00', '12:30', { category: 'pause' }),
      [work],
      options(),
    );
    expect(spans(result.entries)).toEqual([
      ['08:00', '12:00'],
      ['12:00', '12:30'],
      ['12:30', '16:00'],
    ]);
  });

  it('removes entries the candidate covers completely', () => {
    const covered = entry(D, '09:00', '10:00');
    const result = makeRoomFor(entry(D, '08:00', '11:00'), [covered], options());
    expect(result.adjustments).toEqual([{ id: covered.id, kind: 'removed' }]);
    expect(spans(result.entries)).toEqual([['08:00', '11:00']]);
  });

  it('stops a running entry when the candidate starts later and keeps running', () => {
    const running = entry(D, '08:00', null);
    const result = makeRoomFor(entry(D, '10:00', null), [running], options());
    expect(result.adjustments).toEqual([{ id: running.id, kind: 'stopped' }]);
  });

  it('replaces the edited entry instead of colliding with its old version', () => {
    const original = entry(D, '08:00', '09:00');
    const next = entry(D, '09:00', '10:00');
    const edited = { ...original, end: at(D, '09:30'), updatedAt: NOW };
    const result = makeRoomFor(edited, [original, next], options());
    expect(spans(result.entries)).toEqual([
      ['08:00', '09:30'],
      ['09:30', '10:00'],
    ]);
    expect(result.entries).toHaveLength(2);
  });
});
