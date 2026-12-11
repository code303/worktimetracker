// CSV export for a month or a free period (UC-14); the backend builds the file.

import { useState } from 'react';
import { addDays, isIsoDate, monthRange, type IsoDate } from '@wtt/shared';
import { useApi } from '../api/context';
import { today } from '../router';

/** The month before the given date as YYYY-MM. */
export function previousMonth(date: IsoDate): string {
  return monthRange(addDays(monthRange(date).from, -1)).from.slice(0, 7);
}

export function Export() {
  const api = useApi();
  const [mode, setMode] = useState<'month' | 'range'>('month');
  const [month, setMonth] = useState(() => previousMonth(today()));
  const [from, setFrom] = useState(() => `${previousMonth(today())}-01`);
  const [to, setTo] = useState(today());

  const range =
    mode === 'month'
      ? /^\d{4}-\d{2}$/.test(month)
        ? monthRange(`${month}-01`)
        : null
      : { from, to };
  const valid =
    range !== null && isIsoDate(range.from) && isIsoDate(range.to) && range.from <= range.to;

  return (
    <div>
      <h1>Export</h1>
      <div className="card form">
        <div className="row" role="group" aria-label="Zeitraum">
          <button type="button" aria-pressed={mode === 'month'} onClick={() => setMode('month')}>
            Monat
          </button>
          <button type="button" aria-pressed={mode === 'range'} onClick={() => setMode('range')}>
            Zeitraum
          </button>
        </div>
        {mode === 'month' ? (
          <label>
            Monat
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
        ) : (
          <div className="row">
            <label>
              Von
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              Bis
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
        )}
        {valid ? (
          <a className="button primary" href={api.exportUrl(range.from, range.to)} download>
            CSV herunterladen
          </a>
        ) : (
          <p className="error">Bitte einen gültigen Zeitraum wählen.</p>
        )}
        <p className="muted">Semikolon-getrennt, UTF-8 mit BOM – öffnet direkt in Excel.</p>
      </div>
    </div>
  );
}
