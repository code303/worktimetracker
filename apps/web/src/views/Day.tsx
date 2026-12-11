// Day view, the start page (UC-11): live capture, totals, entries, absence and time account.

import { useState } from 'react';
import {
  ABSENCE_LABELS,
  CATEGORY_LABELS,
  addDays,
  countedMinutes,
  daySummary,
  formatHm,
  holidayOn,
  toBerlinTime,
  type AbsenceType,
  type Entry,
  type IsoDate,
} from '@wtt/shared';
import { useApi } from '../api/context';
import {
  useAbsences,
  useAccount,
  useChange,
  useEntries,
  useRunning,
  useTargetHours,
} from '../api/queries';
import { EntryDialog } from '../components/EntryDialog';
import { LiveCapture } from '../components/LiveCapture';
import { ConfirmButton, DiffTile, ErrorText, Totals } from '../components/ui';
import { formatLongDate } from '../format';
import { useNow } from '../hooks/useNow';
import { navigate, today } from '../router';

function DayNav({ date }: { date: IsoDate }) {
  const go = (d: IsoDate) => navigate({ view: 'day', date: d });
  return (
    <div className="daynav">
      <button type="button" aria-label="Vorheriger Tag" onClick={() => go(addDays(date, -1))}>
        ←
      </button>
      <button type="button" onClick={() => go(today())} disabled={date === today()}>
        Heute
      </button>
      <button type="button" aria-label="Nächster Tag" onClick={() => go(addDays(date, 1))}>
        →
      </button>
      <input
        type="date"
        aria-label="Datum"
        value={date}
        onChange={(e) => e.target.value && go(e.target.value)}
      />
    </div>
  );
}

function AbsenceControl({ date }: { date: IsoDate }) {
  const api = useApi();
  const absences = useAbsences(date, date);
  const mark = useChange((input: { type: AbsenceType; halfDay: boolean }) =>
    api.createAbsence({ date, ...input }),
  );
  const remove = useChange((id: string) => api.deleteAbsence(id));
  const current = absences.data?.[0];
  if (current) {
    return (
      <p className="absence">
        {ABSENCE_LABELS[current.type]} ({current.halfDay ? 'halber Tag' : 'ganzer Tag'}){' '}
        <button type="button" className="link" onClick={() => remove.mutate(current.id)}>
          Entfernen
        </button>
      </p>
    );
  }
  const options: { label: string; type: AbsenceType; halfDay: boolean }[] = [
    { label: 'Urlaub', type: 'urlaub', halfDay: false },
    { label: 'Urlaub ½', type: 'urlaub', halfDay: true },
    { label: 'Krank', type: 'krank', halfDay: false },
    { label: 'Krank ½', type: 'krank', halfDay: true },
  ];
  return (
    <div className="row absence-buttons" role="group" aria-label="Abwesenheit markieren">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          onClick={() => mark.mutate({ type: o.type, halfDay: o.halfDay })}
        >
          {o.label}
        </button>
      ))}
      <ErrorText error={mark.error} />
    </div>
  );
}

function EntryList({
  entries,
  now,
  onEdit,
}: {
  entries: Entry[];
  now: Date;
  onEdit: (e: Entry) => void;
}) {
  const api = useApi();
  const remove = useChange((id: string) => api.deleteEntry(id));
  if (entries.length === 0) return <p className="muted">Keine Einträge.</p>;
  return (
    <table className="entries">
      <thead>
        <tr>
          <th>Zeit</th>
          <th>Dauer</th>
          <th>Kategorie</th>
          <th>Titel</th>
          <th>Jira-ID</th>
          <th aria-label="Aktionen" />
        </tr>
      </thead>
      <tbody>
        {entries.map((e) => (
          <tr key={e.id} className={e.category}>
            <td>
              {toBerlinTime(e.start)}–{e.end ? toBerlinTime(e.end) : 'läuft'}
            </td>
            <td>{formatHm(countedMinutes(e, now.toISOString()))}</td>
            <td>{CATEGORY_LABELS[e.category]}</td>
            <td>{e.title}</td>
            <td>{e.jiraId}</td>
            <td className="actions">
              <button type="button" className="link" onClick={() => onEdit(e)}>
                Bearbeiten
              </button>
              <ConfirmButton
                label="Löschen"
                confirmLabel="Wirklich löschen"
                onConfirm={() => remove.mutate(e.id)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Day({ date }: { date: IsoDate }) {
  const now = useNow();
  const entries = useEntries(date, date);
  const absences = useAbsences(date, date);
  const targets = useTargetHours();
  const running = useRunning();
  const account = useAccount();
  const [dialog, setDialog] = useState<{ entry?: Entry } | null>(null);

  const holiday = holidayOn(date);
  const summary =
    entries.data && absences.data && targets.data
      ? daySummary(date, {
          entries: entries.data,
          absences: absences.data,
          targetHistory: targets.data,
          now: now.toISOString(),
        })
      : null;

  return (
    <div className="day">
      <h1>{formatLongDate(date)}</h1>
      <DayNav date={date} />
      {holiday && (
        <p className="holiday">
          Feiertag: {holiday.name}
          {holiday.kind === 'half' ? ' (halber Tag)' : ''}
        </p>
      )}
      <LiveCapture running={running.data?.entry ?? null} />
      {summary && <Totals actual={summary.actual} target={summary.target} diff={summary.diff} />}
      {account.data && (
        <div className="tiles">
          <DiffTile label="Zeitkonto bis gestern" minutes={account.data.balance} />
          <DiffTile label="Heute" minutes={account.data.today.diff} />
        </div>
      )}
      <section className="card">
        <div className="section-head">
          <h2>Einträge</h2>
          <button type="button" onClick={() => setDialog({})}>
            Eintrag hinzufügen
          </button>
        </div>
        <ErrorText error={entries.error} />
        {entries.data && (
          <EntryList entries={entries.data} now={now} onEdit={(entry) => setDialog({ entry })} />
        )}
      </section>
      <section className="card">
        <h2>Abwesenheit</h2>
        <AbsenceControl date={date} />
      </section>
      {dialog && <EntryDialog date={date} entry={dialog.entry} onClose={() => setDialog(null)} />}
    </div>
  );
}
