// Mark a period as vacation or sick leave (UC-07).

import { useState, type FormEvent } from 'react';
import {
  ABSENCE_LABELS,
  expandAbsenceRange,
  formatDate,
  isIsoDate,
  type AbsenceType,
} from '@wtt/shared';
import { useApi } from '../api/context';
import { useAbsences, useChange } from '../api/queries';
import { ConfirmButton, ErrorText } from '../components/ui';
import { formatWeekday } from '../format';
import { today } from '../router';

export function Absences() {
  const api = useApi();
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(today());
  const [type, setType] = useState<AbsenceType>('urlaub');
  const year = from.slice(0, 4);
  const list = useAbsences(`${year}-01-01`, `${year}-12-31`);
  const mark = useChange(() => api.absenceRange({ from, to, type }));
  const remove = useChange((id: string) => api.deleteAbsence(id));

  const valid = isIsoDate(from) && isIsoDate(to) && from <= to;
  const days = valid ? expandAbsenceRange(from, to) : [];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid && days.length > 0) mark.mutate(undefined);
  };

  return (
    <div>
      <h1>Abwesenheiten</h1>
      <form className="card form" onSubmit={submit}>
        <div className="row">
          <label>
            Von
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </label>
          <label>
            Bis
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} required />
          </label>
          <label>
            Art
            <select value={type} onChange={(e) => setType(e.target.value as AbsenceType)}>
              <option value="urlaub">Urlaub</option>
              <option value="krank">Krank</option>
            </select>
          </label>
        </div>
        <p className="muted" aria-live="polite">
          {!valid
            ? '„Bis“ darf nicht vor „Von“ liegen.'
            : `${days.length} ${days.length === 1 ? 'Tag wird' : 'Tage werden'} markiert` +
              (days.some((d) => d.halfDay) ? ' (24./31.12. als halbe Tage)' : '') +
              '. Wochenenden und Feiertage werden übersprungen.'}
        </p>
        <ErrorText error={mark.error} />
        <button
          type="submit"
          className="primary"
          disabled={!valid || days.length === 0 || mark.isPending}
        >
          Markieren
        </button>
      </form>
      <h2>{year}</h2>
      {list.data && list.data.length === 0 && <p className="muted">Keine Abwesenheiten.</p>}
      <ul className="absence-list">
        {list.data?.map((a) => (
          <li key={a.id}>
            {formatWeekday(a.date)} {formatDate(a.date)} – {ABSENCE_LABELS[a.type]}
            {a.halfDay ? ' (halber Tag)' : ''}
            <ConfirmButton
              label="Entfernen"
              confirmLabel="Wirklich entfernen"
              onConfirm={() => remove.mutate(a.id)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
