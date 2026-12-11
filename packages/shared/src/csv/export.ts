// CSV export for Excel with German settings (ADR-0017, UC-14).

import { ABSENCE_LABELS } from '../schemas/absence';
import { CATEGORY_LABELS, type Entry } from '../schemas/entry';
import { formatBerlinDateTime, formatDate, toBerlinDate } from '../time/berlin';
import { eachDay, type IsoDate } from '../time/calendar';
import { durationMinutes, formatDecimalHours } from '../time/duration';
import { indexByDay, summarizeDay, type AbsenceInput } from '../calc/day';
import type { TargetHistory } from '../calc/target';

export const CSV_HEADER = ['Startzeit', 'Endzeit', 'Dauer', 'Kategorie', 'Titel', 'Jira-ID'];

const BOM = '﻿';
const EOL = '\r\n';

export type CsvEntry = Pick<Entry, 'start' | 'end' | 'category' | 'title' | 'jiraId' | 'deletedAt'>;

export interface CsvInput {
  from: IsoDate;
  to: IsoDate;
  entries: readonly CsvEntry[];
  absences: readonly AbsenceInput[];
  targetHistory: TargetHistory;
}

/** Quotes a field if it contains a separator, quote or line break. */
export function escapeCsvField(value: string): string {
  return /[;"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

const row = (fields: string[]): string => fields.map(escapeCsvField).join(';');

/**
 * Builds the CSV file: UTF-8 with BOM, semicolon, CRLF. Per day: holiday and absence rows with
 * the credited duration (date only, no end time), then the finished entries in order.
 * Running and deleted entries are not exported.
 */
export function buildCsv(input: CsvInput): string {
  const finished = input.entries
    .filter((e): e is CsvEntry & { end: string } => e.deletedAt === null && e.end !== null)
    .map((e) => ({ ...e, date: toBerlinDate(e.start) }))
    .filter((e) => e.date >= input.from && e.date <= input.to)
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));

  // Credits are independent of entries, so no entries and no "now" are needed here.
  const index = indexByDay({
    entries: [],
    absences: input.absences,
    targetHistory: input.targetHistory,
    now: new Date(0).toISOString(),
  });

  const lines = [row(CSV_HEADER)];
  let next = 0;
  for (const date of eachDay(input.from, input.to)) {
    const day = summarizeDay(date, index.get(date), input.targetHistory);
    if (day.holiday && day.holidayCredit > 0) {
      lines.push(
        row([
          formatDate(date),
          '',
          formatDecimalHours(day.holidayCredit),
          'Feiertag',
          day.holiday.name,
          '',
        ]),
      );
    }
    for (const a of day.absences) {
      if (a.credit > 0) {
        lines.push(
          row([formatDate(date), '', formatDecimalHours(a.credit), ABSENCE_LABELS[a.type], '', '']),
        );
      }
    }
    while (next < finished.length && finished[next]?.date === date) {
      const e = finished[next++] as (typeof finished)[number];
      lines.push(
        row([
          formatBerlinDateTime(e.start),
          formatBerlinDateTime(e.end),
          formatDecimalHours(durationMinutes(e.start, e.end)),
          CATEGORY_LABELS[e.category],
          e.title,
          e.jiraId ?? '',
        ]),
      );
    }
  }
  return BOM + lines.join(EOL) + EOL;
}
