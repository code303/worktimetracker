// Marking a period as vacation or sick leave (UC-07).

import { holidayOn } from '../holidays/saxony';
import { eachDay, isWeekend, type IsoDate } from '../time/calendar';

export interface AbsenceDay {
  date: IsoDate;
  halfDay: boolean;
}

/**
 * The days to mark for a period: weekends and full holidays are skipped; on 24 and 31 December
 * a half day is marked so that, together with the half holiday credit, the day is full.
 */
export function expandAbsenceRange(from: IsoDate, to: IsoDate): AbsenceDay[] {
  const days: AbsenceDay[] = [];
  for (const date of eachDay(from, to)) {
    if (isWeekend(date)) continue;
    const holiday = holidayOn(date);
    if (holiday?.kind === 'full') continue;
    days.push({ date, halfDay: holiday?.kind === 'half' });
  }
  return days;
}
