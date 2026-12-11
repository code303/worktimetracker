// Settings (UC-10): weekly target valid from a Monday, time account start, reminder thresholds.

import { useState, type FormEvent } from 'react';
import {
  formatDate,
  formatHm,
  isMonday,
  isIsoDate,
  isTime,
  parseHm,
  type Settings as SettingsData,
} from '@wtt/shared';
import { useApi } from '../api/context';
import { useChange, useSettings, useTargetHours } from '../api/queries';
import { ConfirmButton, ErrorText } from '../components/ui';
import { formatDiff } from '../format';

/** Validates a weekly target input; returns minutes or a German error. */
export function parseWeeklyTarget(input: string): number | string {
  const minutes = parseHm(input);
  if (minutes === null || minutes < 0)
    return 'Bitte das Wochen-Soll als Stunden:Minuten angeben, z. B. 38:30';
  if (minutes % 10 !== 0) return 'Das Wochen-Soll muss in 10-Minuten-Schritten angegeben werden';
  return minutes;
}

function TargetHistory() {
  const api = useApi();
  const history = useTargetHours();
  const [validFrom, setValidFrom] = useState('');
  const [hours, setHours] = useState('40:00');
  const [invalid, setInvalid] = useState<string | null>(null);
  const create = useChange((input: { validFrom: string; weeklyTargetMinutes: number }) =>
    api.createTargetHours(input),
  );
  const remove = useChange((id: string) => api.deleteTargetHours(id));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const minutes = parseWeeklyTarget(hours);
    if (!isIsoDate(validFrom) || !isMonday(validFrom))
      return setInvalid('„Gültig ab“ muss ein Montag sein');
    if (typeof minutes === 'string') return setInvalid(minutes);
    setInvalid(null);
    create.mutate({ validFrom, weeklyTargetMinutes: minutes });
  };

  return (
    <section className="card">
      <h2>Wochen-Soll</h2>
      <p className="muted">
        Ohne Eintrag gilt 40:00. Eine Änderung wirkt ab dem gewählten Montag, nicht rückwirkend.
      </p>
      <ul>
        {history.data?.map((t) => (
          <li key={t.id}>
            ab {formatDate(t.validFrom)}: {formatHm(t.weeklyTargetMinutes)} h pro Woche
            <ConfirmButton
              label="Löschen"
              confirmLabel="Wirklich löschen"
              onConfirm={() => remove.mutate(t.id)}
            />
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={submit}>
        <label>
          Gültig ab (Montag)
          <input
            type="date"
            value={validFrom}
            onChange={(e) => setValidFrom(e.target.value)}
            required
          />
        </label>
        <label>
          Stunden pro Woche
          <input
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder="40:00"
            required
          />
        </label>
        <button type="submit" className="primary">
          Hinzufügen
        </button>
      </form>
      {invalid && (
        <p className="error" role="alert">
          {invalid}
        </p>
      )}
      <ErrorText error={create.error} />
    </section>
  );
}

function GeneralSettings({ settings }: { settings: SettingsData }) {
  const api = useApi();
  const [startDate, setStartDate] = useState(settings.balanceStartDate);
  const [startBalance, setStartBalance] = useState(formatDiff(settings.balanceStartMinutes));
  const [reminderAfter, setReminderAfter] = useState(formatHm(settings.reminderAfterMinutes));
  const [reminderAt, setReminderAt] = useState(settings.reminderAtTime);
  const [invalid, setInvalid] = useState<string | null>(null);
  const save = useChange((input: Omit<SettingsData, 'updatedAt'>) => api.updateSettings(input));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const balance = parseHm(startBalance);
    const after = parseHm(reminderAfter);
    if (!isIsoDate(startDate)) return setInvalid('Bitte ein Startdatum angeben');
    if (balance === null)
      return setInvalid('Startsaldo bitte als ±Stunden:Minuten angeben, z. B. -1:30');
    if (after === null || after <= 0)
      return setInvalid('Erinnerung nach … bitte als Stunden:Minuten angeben');
    if (!isTime(reminderAt)) return setInvalid('Uhrzeit bitte als HH:MM angeben');
    setInvalid(null);
    save.mutate({
      balanceStartDate: startDate,
      balanceStartMinutes: balance,
      reminderAfterMinutes: after,
      reminderAtTime: reminderAt,
    });
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Zeitkonto</h2>
      <div className="row">
        <label>
          Startdatum
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </label>
        <label>
          Startsaldo (±h:mm)
          <input value={startBalance} onChange={(e) => setStartBalance(e.target.value)} />
        </label>
      </div>
      <h2>Erinnerung in der App</h2>
      <div className="row">
        <label>
          Nach (h:mm)
          <input value={reminderAfter} onChange={(e) => setReminderAfter(e.target.value)} />
        </label>
        <label>
          Ab Uhrzeit
          <input type="time" value={reminderAt} onChange={(e) => setReminderAt(e.target.value)} />
        </label>
      </div>
      {invalid && (
        <p className="error" role="alert">
          {invalid}
        </p>
      )}
      <ErrorText error={save.error} />
      {save.isSuccess && <p className="ok">Gespeichert.</p>}
      <button type="submit" className="primary" disabled={save.isPending}>
        Speichern
      </button>
    </form>
  );
}

export function Settings() {
  const settings = useSettings();
  return (
    <div>
      <h1>Einstellungen</h1>
      <TargetHistory />
      {settings.data && <GeneralSettings key={settings.data.updatedAt} settings={settings.data} />}
      <ErrorText error={settings.error} />
    </div>
  );
}
