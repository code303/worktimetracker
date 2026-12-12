// "Forgot to stop" reminders (UC-19, ADR-0010): when a running entry should trigger a notification.

import type { Settings } from '../schemas/settings';
import { berlinLocalToUtc, toBerlinDate, type Instant } from '../time/berlin';

export type ReminderSettings = Pick<Settings, 'reminderAfterMinutes' | 'reminderAtTime'>;

/**
 * Reminder times for an entry running since `start`, in ascending order.
 * - After `reminderAfterMinutes` of running time.
 * - At `reminderAtTime` on the Berlin start day, unless the entry started at or after it.
 * Both apply to every category, breaks included. Times not after `now` are dropped.
 */
export function reminderTimes(start: Instant, settings: ReminderSettings, now: Instant): Instant[] {
  const startMs = Date.parse(start);
  const times = [startMs + settings.reminderAfterMinutes * 60_000];
  const atTime = Date.parse(berlinLocalToUtc(toBerlinDate(start), settings.reminderAtTime));
  if (atTime > startMs) times.push(atTime);
  const nowMs = Date.parse(now);
  return [...new Set(times)]
    .filter((ms) => ms > nowMs)
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms).toISOString());
}
