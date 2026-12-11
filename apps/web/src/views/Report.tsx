// Report for a day, week or month (UC-12), per category (UC-13), with the time account (UC-09).

import {
  ABSENCE_LABELS,
  CATEGORIES,
  CATEGORY_LABELS,
  addDays,
  formatDate,
  formatHm,
  monthRange,
  weekRange,
  type DateRange,
  type IsoDate,
} from '@wtt/shared';
import { useAccount, useReport } from '../api/queries';
import { DiffTile, ErrorText, Tile, Totals } from '../components/ui';
import { formatDiff, formatLongDate, formatMonth, formatWeekday } from '../format';
import { navigate, today, type Period } from '../router';

const PERIODS: { period: Period; label: string }[] = [
  { period: 'tag', label: 'Tag' },
  { period: 'woche', label: 'Woche' },
  { period: 'monat', label: 'Monat' },
];

export function periodRange(period: Period, date: IsoDate): DateRange {
  if (period === 'tag') return { from: date, to: date };
  return period === 'woche' ? weekRange(date) : monthRange(date);
}

function shift(period: Period, date: IsoDate, direction: 1 | -1): IsoDate {
  if (period === 'tag') return addDays(date, direction);
  if (period === 'woche') return addDays(date, 7 * direction);
  const { from, to } = monthRange(date);
  return direction === 1 ? addDays(to, 1) : monthRange(addDays(from, -1)).from;
}

function title(period: Period, range: DateRange): string {
  if (period === 'tag') return formatLongDate(range.from);
  if (period === 'monat') return formatMonth(range.from);
  return `Woche ${formatDate(range.from)} – ${formatDate(range.to)}`;
}

export function Report({ period, date }: { period: Period; date: IsoDate }) {
  const range = periodRange(period, date);
  const report = useReport(range.from, range.to);
  const account = useAccount();
  const go = (p: Period, d: IsoDate) => navigate({ view: 'report', period: p, date: d });

  return (
    <div className="report">
      <h1>Report</h1>
      <div className="row" role="group" aria-label="Zeitraum">
        {PERIODS.map((p) => (
          <button
            key={p.period}
            type="button"
            aria-pressed={p.period === period}
            onClick={() => go(p.period, date)}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="daynav">
        <button
          type="button"
          aria-label="Zurück"
          onClick={() => go(period, shift(period, date, -1))}
        >
          ←
        </button>
        <strong>{title(period, range)}</strong>
        <button
          type="button"
          aria-label="Weiter"
          onClick={() => go(period, shift(period, date, 1))}
        >
          →
        </button>
        <button type="button" onClick={() => go(period, today())}>
          Aktuell
        </button>
      </div>
      <ErrorText error={report.error} />
      {report.data && (
        <>
          <Totals actual={report.data.actual} target={report.data.target} diff={report.data.diff} />
          <div className="tiles">
            <Tile label="Arbeitszeit" value={formatHm(report.data.worked)} />
            <Tile label="Feiertage" value={formatHm(report.data.holidayCredit)} />
            <Tile label="Urlaub/Krank" value={formatHm(report.data.absenceCredit)} />
          </div>
          {period !== 'tag' && (
            <table className="days">
              <thead>
                <tr>
                  <th>Tag</th>
                  <th>Soll</th>
                  <th>Ist</th>
                  <th>Differenz</th>
                  <th>Hinweis</th>
                </tr>
              </thead>
              <tbody>
                {report.data.days.map((d) => (
                  <tr key={d.date}>
                    <td>
                      <a href={`#/tag/${d.date}`}>
                        {formatWeekday(d.date)} {formatDate(d.date)}
                      </a>
                    </td>
                    <td>{formatHm(d.target)}</td>
                    <td>{formatHm(d.actual)}</td>
                    <td>{formatDiff(d.diff)}</td>
                    <td>
                      {[
                        d.holiday?.name,
                        ...d.absences.map((a) => ABSENCE_LABELS[a.type] + (a.halfDay ? ' ½' : '')),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <h2>Nach Kategorie</h2>
          <table className="categories-table">
            <tbody>
              {CATEGORIES.map((c) => (
                <tr key={c}>
                  <td>{CATEGORY_LABELS[c]}</td>
                  <td>{formatHm(report.data.categories[c])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {account.data && (
        <>
          <h2>Zeitkonto</h2>
          <div className="tiles">
            <DiffTile label="Bis gestern" minutes={account.data.balance} />
            <DiffTile label="Heute" minutes={account.data.today.diff} />
          </div>
        </>
      )}
    </div>
  );
}
