// Reports over a date range (UC-12) and totals per category (UC-13).

import { CATEGORIES, type Category } from '../schemas/entry';
import { toBerlinDate, type Instant } from '../time/berlin';
import { eachDay, type IsoDate } from '../time/calendar';
import {
  countedMinutes,
  indexByDay,
  summarizeDay,
  type CalcInput,
  type DaySummary,
  type EntryInput,
} from './day';

export interface RangeSummary {
  from: IsoDate;
  to: IsoDate;
  target: number;
  worked: number;
  holidayCredit: number;
  absenceCredit: number;
  actual: number;
  diff: number;
  days: DaySummary[];
}

/** Sums all days from `from` to `to` (inclusive). */
export function rangeSummary(from: IsoDate, to: IsoDate, input: CalcInput): RangeSummary {
  const index = indexByDay(input);
  const days = eachDay(from, to).map((date) =>
    summarizeDay(date, index.get(date), input.targetHistory),
  );
  const sum = (key: 'target' | 'worked' | 'holidayCredit' | 'absenceCredit'): number =>
    days.reduce((total, day) => total + day[key], 0);
  const target = sum('target');
  const worked = sum('worked');
  const holidayCredit = sum('holidayCredit');
  const absenceCredit = sum('absenceCredit');
  const actual = worked + holidayCredit + absenceCredit;
  return {
    from,
    to,
    target,
    worked,
    holidayCredit,
    absenceCredit,
    actual,
    diff: actual - target,
    days,
  };
}

/** Minutes per category (breaks included) for entries starting within the range. */
export function categoryTotals(
  from: IsoDate,
  to: IsoDate,
  entries: readonly EntryInput[],
  now: Instant,
): Record<Category, number> {
  const totals = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  for (const entry of entries) {
    if (entry.deletedAt !== null) continue;
    const date = toBerlinDate(entry.start);
    if (date >= from && date <= to) totals[entry.category] += countedMinutes(entry, now);
  }
  return totals;
}
