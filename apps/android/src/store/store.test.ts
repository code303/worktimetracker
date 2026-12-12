import { describe, expect, it } from 'vitest';
import { daySummary, entrySchema, timeAccount } from '@wtt/shared';
import { migrate } from '../db/migrations';
import { at, setup } from '../test/harness';

const work = { category: 'arbeit' as const, title: 'Doku', jiraId: null };

describe('migrations', () => {
  it('can run twice', () => {
    const { db, store } = setup();
    migrate(db);
    expect(store.pendingCount()).toBe(0);
  });
});

describe('live capture', () => {
  it('starts, switches seamlessly and stops (UC-01, UC-02)', () => {
    const { store, setClock } = setup();
    const first = store.start(work);
    expect(first.start).toBe(at('2026-12-09', '08:00'));
    expect(store.running()?.id).toBe(first.id);

    setClock('2026-12-09', '12:00', 30);
    const pause = store.start({ category: 'pause', title: '', jiraId: null });
    expect(pause.start).toBe(at('2026-12-09', '12:00'));
    expect(store.entry(first.id)?.end).toBe(at('2026-12-09', '12:00'));
    expect(store.running()?.id).toBe(pause.id);

    setClock('2026-12-09', '12:30');
    const stopped = store.stop();
    expect(stopped?.end).toBe(at('2026-12-09', '12:30'));
    expect(store.running()).toBeUndefined();
    expect(store.stop()).toBeNull();
    for (const e of store.entries()) expect(entrySchema.safeParse(e).success).toBe(true);
  });

  it('removes an entry stopped in its first minute', () => {
    const { store, setClock } = setup();
    const entry = store.start(work);
    setClock('2026-12-09', '08:00', 50);
    expect(store.stop()?.deletedAt).not.toBeNull();
    expect(store.entries()).toEqual([]);
    expect(store.entry(entry.id)?.deletedAt).not.toBeNull();
  });
});

describe('manual entries', () => {
  const input = (from: string, to: string | null, title = 'Doku') => ({
    start: at('2026-12-09', from),
    end: to === null ? null : at('2026-12-09', to),
    category: 'arbeit' as const,
    title,
    jiraId: null,
  });

  it('adds and edits an entry, trimming title and Jira ID', () => {
    const { store } = setup();
    const added = store.save(
      { ...input('08:00', '12:00', '  Doku '), jiraId: ' PROJ-1 ' },
      { resolve: false },
    );
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.entry).toMatchObject({ title: 'Doku', jiraId: 'PROJ-1' });
    const edited = store.save(
      { ...input('08:00', '13:00'), jiraId: '  ' },
      { id: added.entry.id, resolve: false },
    );
    expect(edited.ok && edited.entry.id).toBe(added.entry.id);
    expect(store.entries()).toHaveLength(1);
    expect(store.entries()[0]).toMatchObject({ end: at('2026-12-09', '13:00'), jiraId: null });
  });

  it('rejects an end before the start', () => {
    const { store } = setup();
    expect(() => store.save(input('12:00', '08:00'), { resolve: false })).toThrow(RangeError);
  });

  it('proposes a split for an overlap and applies it only with resolve (UC-04, ADR-0015)', () => {
    const { store } = setup();
    const outer = store.save(input('08:00', '16:00'), { resolve: false });
    const pause = { ...input('12:00', '12:30', 'Mittag'), category: 'pause' as const };

    const proposal = store.save(pause, { resolve: false });
    expect(proposal.ok).toBe(false);
    if (proposal.ok || !outer.ok) return;
    expect(proposal.conflicts.map((e) => e.id)).toEqual([outer.entry.id]);
    expect(proposal.adjustments).toEqual([
      expect.objectContaining({ id: outer.entry.id, kind: 'split' }),
    ]);
    expect(store.entries()).toHaveLength(1);

    expect(store.save(pause, { resolve: true }).ok).toBe(true);
    expect(store.entries().map((e) => [e.start, e.end])).toEqual([
      [at('2026-12-09', '08:00'), at('2026-12-09', '12:00')],
      [at('2026-12-09', '12:00'), at('2026-12-09', '12:30')],
      [at('2026-12-09', '12:30'), at('2026-12-09', '16:00')],
    ]);
  });

  it('counts an entry over midnight to its start day', () => {
    const { store } = setup();
    store.save({ ...input('22:00', null), end: at('2026-12-10', '02:00') }, { resolve: false });
    expect(store.entriesBetween('2026-12-09', '2026-12-09')).toHaveLength(1);
    expect(store.entriesBetween('2026-12-10', '2026-12-10')).toHaveLength(0);
    expect(daySummary('2026-12-09', store.calcInput()).worked).toBe(240);
  });

  it('deletes softly', () => {
    const { store } = setup();
    const saved = store.save(input('08:00', '12:00'), { resolve: false });
    if (!saved.ok) throw new Error('not saved');
    store.remove(saved.entry.id);
    store.remove(saved.entry.id);
    store.remove('unknown');
    expect(store.entries()).toEqual([]);
    expect(store.pendingChanges().changes.entries[0]?.deletedAt).not.toBeNull();
  });
});

describe('absences (UC-07)', () => {
  it('keeps one absence per day and removes it softly', () => {
    const { store } = setup();
    const first = store.setAbsence('2026-12-10', 'urlaub', false);
    const second = store.setAbsence('2026-12-10', 'krank', true);
    expect(store.absenceOn('2026-12-10')).toMatchObject({ id: second.id, type: 'krank' });
    expect(
      store.pendingChanges().changes.absences.find((a) => a.id === first.id)?.deletedAt,
    ).not.toBeNull();
    store.removeAbsence(second.id);
    store.removeAbsence(second.id);
    expect(store.absenceOn('2026-12-10')).toBeUndefined();
  });
});

describe('calculations', () => {
  it('feeds the shared rules: running entries count up to now', () => {
    const { store, setClock } = setup();
    store.start(work);
    setClock('2026-12-09', '10:30');
    const input = store.calcInput();
    expect(daySummary('2026-12-09', input)).toMatchObject({ worked: 150, target: 480 });
    expect(timeAccount('2026-12-09', store.settings(), input).balance).toBe(0);
  });

  it('uses default settings before the first sync', () => {
    const { store } = setup();
    expect(store.settings()).toMatchObject({
      balanceStartDate: '2026-12-09',
      balanceStartMinutes: 0,
      reminderAfterMinutes: 600,
      reminderAtTime: '19:00',
    });
  });
});

describe('pending changes', () => {
  it('counts and lists dirty records, clears and resets', () => {
    const { store } = setup();
    expect(store.pendingCount()).toBe(0);
    expect(store.cursor()).toBe(0);
    store.start(work);
    store.setAbsence('2026-12-10', 'urlaub', false);
    expect(store.pendingCount()).toBe(2);
    const { changes, sent } = store.pendingChanges();
    expect(changes.entries).toHaveLength(1);
    expect(changes.absences).toHaveLength(1);
    expect(sent).toHaveLength(2);

    store.setMeta('cursor', '7');
    expect(store.cursor()).toBe(7);
    store.clear();
    expect(store.pendingCount()).toBe(0);
    expect(store.cursor()).toBe(0);
  });
});
