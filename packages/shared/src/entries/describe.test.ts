import { describe, expect, it } from 'vitest';
import { entry } from '../test-utils';
import { describeAdjustments, describeEntry, titleWithJira } from './describe';

describe('describe', () => {
  it('describes entries with and without title', () => {
    expect(describeEntry(entry('2026-12-09', '08:00', '16:00', { title: 'Doku' }))).toBe(
      'Arbeit „Doku“ (08:00–16:00)',
    );
    expect(
      describeEntry(entry('2026-12-09', '12:00', null, { category: 'pause', title: '' })),
    ).toBe('Pause (12:00–läuft)');
  });

  it('joins title and Jira ID without repeating an equal pair', () => {
    expect(titleWithJira({ title: 'Doku', jiraId: 'PROJ-1' })).toBe('Doku · PROJ-1');
    expect(titleWithJira({ title: 'PROJ-7', jiraId: 'PROJ-7' })).toBe('PROJ-7');
    expect(titleWithJira({ title: '', jiraId: 'PROJ-7' })).toBe('PROJ-7');
    expect(titleWithJira({ title: 'Doku', jiraId: null })).toBe('Doku');
    expect(titleWithJira({ title: '', jiraId: null })).toBe('');
  });

  it('describes every kind of adjustment', () => {
    const e = entry('2026-12-09', '08:00', '16:00', { title: 'Doku' });
    const kinds = ['stopped', 'trimmed', 'split', 'removed'] as const;
    expect(
      describeAdjustments(
        kinds.map((kind) => ({ id: e.id, kind })),
        [e],
      ),
    ).toEqual([
      'Arbeit „Doku“ (08:00–16:00) wird beendet',
      'Arbeit „Doku“ (08:00–16:00) wird gekürzt',
      'Arbeit „Doku“ (08:00–16:00) wird geteilt',
      'Arbeit „Doku“ (08:00–16:00) wird gelöscht',
    ]);
    expect(describeAdjustments([{ id: 'x', kind: 'removed' }], [])).toEqual([
      'Eintrag wird gelöscht',
    ]);
  });
});
