import { describe, expect, it } from 'vitest';
import { entry } from '../test-utils';
import { recentTitles } from './recent';

describe('recentTitles', () => {
  it('returns distinct title/Jira combinations of a category, newest first, at most five', () => {
    const entries = [
      entry('2026-12-01', '08:00', '09:00', { title: 'PROJ-1 Login', jiraId: 'PROJ-1' }),
      entry('2026-12-02', '08:00', '09:00', { title: 'PROJ-2 Export', jiraId: 'PROJ-2' }),
      entry('2026-12-03', '08:00', '09:00', { title: 'PROJ-1 Login', jiraId: 'PROJ-1' }),
      entry('2026-12-03', '10:00', '11:00', { title: 'PROJ-1 Login', jiraId: null }),
      entry('2026-12-04', '08:00', '09:00', { title: 'Daily', category: 'meeting' }),
      entry('2026-12-05', '08:00', '09:00', {
        title: 'Gelöscht',
        deletedAt: '2026-12-05T10:00:00.000Z',
      }),
      entry('2026-11-01', '08:00', '09:00', { title: 'A' }),
      entry('2026-11-02', '08:00', '09:00', { title: 'B' }),
      entry('2026-11-03', '08:00', '09:00', { title: 'C' }),
    ];
    expect(recentTitles(entries, 'arbeit')).toEqual([
      { title: 'PROJ-1 Login', jiraId: null },
      { title: 'PROJ-1 Login', jiraId: 'PROJ-1' },
      { title: 'PROJ-2 Export', jiraId: 'PROJ-2' },
      { title: 'C', jiraId: null },
      { title: 'B', jiraId: null },
    ]);
    expect(recentTitles(entries, 'meeting')).toEqual([{ title: 'Daily', jiraId: null }]);
    expect(recentTitles(entries, 'pause')).toEqual([]);
    expect(recentTitles(entries, 'arbeit', 1)).toHaveLength(1);
  });
});
