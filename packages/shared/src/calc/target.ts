// Target hours: weekly target from a history of values, each valid from a Monday (ADR-0016, ADR-0019).

import { DEFAULT_WEEKLY_TARGET_MINUTES, type TargetHours } from '../schemas/targetHours';
import { isWeekend, type IsoDate } from '../time/calendar';

export type TargetHistory = readonly Pick<
  TargetHours,
  'validFrom' | 'weeklyTargetMinutes' | 'deletedAt'
>[];

/** Weekly target in minutes on a date: the latest value valid from on or before that date. */
export function weeklyTargetOn(date: IsoDate, history: TargetHistory): number {
  let best: TargetHistory[number] | undefined;
  for (const row of history) {
    if (row.deletedAt !== null || row.validFrom > date) continue;
    if (!best || row.validFrom > best.validFrom) best = row;
  }
  return best ? best.weeklyTargetMinutes : DEFAULT_WEEKLY_TARGET_MINUTES;
}

/** Daily target in minutes: a fifth of the weekly target Monday to Friday, 0 at weekends. */
export function dailyTarget(date: IsoDate, history: TargetHistory): number {
  return isWeekend(date) ? 0 : weeklyTargetOn(date, history) / 5;
}
