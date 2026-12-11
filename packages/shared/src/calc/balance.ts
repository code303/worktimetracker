// Time account: cumulative balance from the start date up to and including yesterday (ADR-0019).

import type { Settings } from '../schemas/settings';
import { addDays, type IsoDate } from '../time/calendar';
import { indexByDay, summarizeDay, type CalcInput, type DaySummary } from './day';
import { rangeSummary } from './report';

export interface TimeAccount {
  /** Starting balance plus the differences of all days from the start date to yesterday. */
  balance: number;
  /** Today, shown separately. */
  today: DaySummary;
}

export function timeAccount(
  today: IsoDate,
  settings: Pick<Settings, 'balanceStartDate' | 'balanceStartMinutes'>,
  input: CalcInput,
): TimeAccount {
  const yesterday = addDays(today, -1);
  const past = rangeSummary(settings.balanceStartDate, yesterday, input);
  return {
    balance: settings.balanceStartMinutes + past.diff,
    today: summarizeDay(today, indexByDay(input).get(today), input.targetHistory),
  };
}
