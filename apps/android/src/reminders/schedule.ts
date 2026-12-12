// Plans the "forgot to stop" notifications for the running entry (UC-19, ADR-0010).

import { reminderTimes, type Instant } from '@wtt/shared';
import type { LocalStore } from '../store/store';

export interface Notifier {
  cancelAll(): Promise<void>;
  /** Schedules one reminder; `remindAt` is offered as the end in "Endzeit wählen". */
  schedule(at: Instant, entryId: string): Promise<void>;
}

/** Replaces all planned reminders; call after every local change and every sync. */
export async function rescheduleReminders(
  store: LocalStore,
  notifier: Notifier,
  now: Date,
): Promise<Instant[]> {
  await notifier.cancelAll();
  const running = store.running();
  if (!running) return [];
  const times = reminderTimes(running.start, store.settings(), now.toISOString());
  for (const at of times) await notifier.schedule(at, running.id);
  return times;
}
