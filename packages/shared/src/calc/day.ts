// Per-day figures: target, worked time and credits for holidays and absences (ADR-0016, ADR-0019).

import { holidayOn, type Holiday } from '../holidays/saxony';
import type { Absence, AbsenceType } from '../schemas/absence';
import type { Entry } from '../schemas/entry';
import { toBerlinDate, type Instant } from '../time/berlin';
import type { IsoDate } from '../time/calendar';
import { dailyTarget, type TargetHistory } from './target';

export type EntryInput = Pick<Entry, 'start' | 'end' | 'category' | 'deletedAt'>;
export type AbsenceInput = Pick<Absence, 'date' | 'type' | 'halfDay' | 'deletedAt'>;

export interface CalcInput {
  entries: readonly EntryInput[];
  absences: readonly AbsenceInput[];
  targetHistory: TargetHistory;
  /** Running entries count up to this moment. */
  now: Instant;
}

export interface AbsenceCredit {
  type: AbsenceType;
  halfDay: boolean;
  /** Minutes credited after applying the cap. */
  credit: number;
}

export interface DaySummary {
  date: IsoDate;
  /** Daily target in minutes. */
  target: number;
  /** Minutes worked (entries without breaks). */
  worked: number;
  holiday: Holiday | undefined;
  holidayCredit: number;
  absences: AbsenceCredit[];
  absenceCredit: number;
  /** worked + holidayCredit + absenceCredit */
  actual: number;
  /** actual − target */
  diff: number;
}

const MINUTE_MS = 60_000;

/** Minutes an entry counts: end − start, or up to `now` while running (never negative). */
export function countedMinutes(entry: Pick<Entry, 'start' | 'end'>, now: Instant): number {
  const end = Date.parse(entry.end ?? now);
  return Math.max(0, Math.round((end - Date.parse(entry.start)) / MINUTE_MS));
}

interface DayData {
  worked: number;
  absences: AbsenceInput[];
}

/** Groups worked minutes and absences by Berlin date; an entry counts to its start day. */
export function indexByDay(input: CalcInput): Map<IsoDate, DayData> {
  const index = new Map<IsoDate, DayData>();
  const day = (date: IsoDate): DayData => {
    let data = index.get(date);
    if (!data) {
      data = { worked: 0, absences: [] };
      index.set(date, data);
    }
    return data;
  };
  for (const entry of input.entries) {
    if (entry.deletedAt !== null || entry.category === 'pause') continue;
    day(toBerlinDate(entry.start)).worked += countedMinutes(entry, input.now);
  }
  for (const absence of input.absences) {
    if (absence.deletedAt === null) day(absence.date).absences.push(absence);
  }
  return index;
}

/** Computes a day from pre-grouped data; see `daySummary`. */
export function summarizeDay(
  date: IsoDate,
  data: DayData | undefined,
  targetHistory: TargetHistory,
): DaySummary {
  const target = dailyTarget(date, targetHistory);
  const holiday = holidayOn(date);
  let holidayCredit = 0;
  if (holiday && target > 0) holidayCredit = holiday.kind === 'full' ? target : target / 2;

  // Holiday and absence credits together are capped at the daily target (ADR-0019).
  let remaining = target - holidayCredit;
  const absences = (data?.absences ?? []).map((a) => {
    const credit = Math.min(remaining, a.halfDay ? target / 2 : target);
    remaining -= credit;
    return { type: a.type, halfDay: a.halfDay, credit };
  });
  const absenceCredit = absences.reduce((sum, a) => sum + a.credit, 0);
  const worked = data?.worked ?? 0;
  const actual = worked + holidayCredit + absenceCredit;
  return {
    date,
    target,
    worked,
    holiday,
    holidayCredit,
    absences,
    absenceCredit,
    actual,
    diff: actual - target,
  };
}

/** Target, worked time, credits and difference of one day. */
export function daySummary(date: IsoDate, input: CalcInput): DaySummary {
  return summarizeDay(date, indexByDay(input).get(date), input.targetHistory);
}
