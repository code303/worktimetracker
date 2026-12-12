import { describe, expect, it } from 'vitest';
import { at, setup } from '../test/harness';
import { rescheduleReminders, type Notifier } from './schedule';

function fakeNotifier() {
  const planned: { at: string; entryId: string }[] = [];
  let cancelled = 0;
  const notifier: Notifier = {
    cancelAll: async () => {
      cancelled++;
      planned.length = 0;
    },
    schedule: async (time, entryId) => {
      planned.push({ at: time, entryId });
    },
  };
  return { notifier, planned, cancelled: () => cancelled };
}

describe('rescheduleReminders (UC-19)', () => {
  it('plans both reminders for the running entry and clears them after the stop', async () => {
    const { store, now, setClock } = setup();
    const fake = fakeNotifier();
    const entry = store.start({ category: 'pause', title: '', jiraId: null });
    expect(await rescheduleReminders(store, fake.notifier, now())).toEqual([
      at('2026-12-09', '18:00'),
      at('2026-12-09', '19:00'),
    ]);
    expect(fake.planned).toEqual([
      { at: at('2026-12-09', '18:00'), entryId: entry.id },
      { at: at('2026-12-09', '19:00'), entryId: entry.id },
    ]);

    setClock('2026-12-09', '09:00');
    store.stop();
    expect(await rescheduleReminders(store, fake.notifier, now())).toEqual([]);
    expect(fake.planned).toEqual([]);
    expect(fake.cancelled()).toBe(2);
  });

  it('uses the synchronised settings', async () => {
    const { store, now } = setup();
    store.applyRemote('settings', {
      balanceStartDate: '2026-12-01',
      balanceStartMinutes: 0,
      reminderAfterMinutes: 1,
      reminderAtTime: '07:00',
      updatedAt: at('2026-12-01', '08:00'),
    });
    store.start({ category: 'arbeit', title: '', jiraId: null });
    expect(await rescheduleReminders(store, fakeNotifier().notifier, now())).toEqual([
      at('2026-12-09', '08:01'),
    ]);
  });
});
