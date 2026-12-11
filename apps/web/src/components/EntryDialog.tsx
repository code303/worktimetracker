// Add or edit an entry (UC-04, UC-05) with the overlap proposal from the server (ADR-0021).

import { useState, type FormEvent } from 'react';
import {
  CATEGORIES,
  CATEGORY_LABELS,
  addDays,
  berlinLocalToUtc,
  isTime,
  toBerlinDate,
  toBerlinTime,
  type Adjustment,
  type Category,
  type Entry,
  type IsoDate,
} from '@wtt/shared';
import type { EntryInput, OverlapDetails } from '../api/api';
import { ApiError } from '../api/client';
import { useApi } from '../api/context';
import { useChange } from '../api/queries';
import { Dialog, ErrorText } from './ui';

const ADJUSTMENT_TEXT: Record<Adjustment['kind'], string> = {
  stopped: 'wird beendet',
  trimmed: 'wird gekürzt',
  split: 'wird geteilt',
  removed: 'wird gelöscht',
};

export function describeEntry(e: Pick<Entry, 'category' | 'title' | 'start' | 'end'>): string {
  const span = `${toBerlinTime(e.start)}–${e.end === null ? 'läuft' : toBerlinTime(e.end)}`;
  return `${CATEGORY_LABELS[e.category]}${e.title ? ` „${e.title}“` : ''} (${span})`;
}

/** German sentences for a proposal, e.g. "Arbeit „Doku“ (08:00–16:00) wird geteilt". */
export function describeProposal(details: OverlapDetails): string[] {
  return details.proposal.adjustments.map((a) => {
    const original = details.conflicts.find((c) => c.id === a.id);
    return `${original ? describeEntry(original) : 'Eintrag'} ${ADJUSTMENT_TEXT[a.kind]}`;
  });
}

interface Props {
  date: IsoDate;
  entry?: Entry;
  onClose: () => void;
}

export function EntryDialog({ date, entry, onClose }: Props) {
  const api = useApi();
  const [day, setDay] = useState(entry ? toBerlinDate(entry.start) : date);
  const [start, setStart] = useState(entry ? toBerlinTime(entry.start) : '');
  const [end, setEnd] = useState(entry?.end ? toBerlinTime(entry.end) : '');
  const [nextDay, setNextDay] = useState(
    entry?.end ? toBerlinDate(entry.end) !== toBerlinDate(entry.start) : false,
  );
  const [category, setCategory] = useState<Category>(entry?.category ?? 'arbeit');
  const [title, setTitle] = useState(entry?.title ?? '');
  const [jiraId, setJiraId] = useState(entry?.jiraId ?? '');
  const [invalid, setInvalid] = useState<string | null>(null);
  const [overlap, setOverlap] = useState<OverlapDetails | null>(null);

  const save = useChange(({ input, resolve }: { input: EntryInput; resolve: boolean }) =>
    entry ? api.updateEntry(entry.id, input, resolve) : api.createEntry(input, resolve),
  );

  const buildInput = (): EntryInput | null => {
    if (!isTime(start)) return fail('Bitte einen Beginn im Format HH:MM angeben');
    if (end !== '' && !isTime(end)) return fail('Bitte ein Ende im Format HH:MM angeben');
    const startUtc = berlinLocalToUtc(day, start);
    const endUtc = end === '' ? null : berlinLocalToUtc(nextDay ? addDays(day, 1) : day, end);
    if (endUtc !== null && Date.parse(endUtc) <= Date.parse(startUtc)) {
      return fail('Das Ende muss nach dem Beginn liegen');
    }
    return {
      start: startUtc,
      end: endUtc,
      category,
      title: title.trim(),
      jiraId: jiraId.trim() || null,
    };
  };

  function fail(message: string): null {
    setInvalid(message);
    return null;
  }

  const submit = (resolve: boolean) => {
    setInvalid(null);
    const input = buildInput();
    if (!input) return;
    save.mutate(
      { input, resolve },
      {
        onSuccess: onClose,
        onError: (error) => {
          if (error instanceof ApiError && error.code === 'overlap') {
            setOverlap(error.details as unknown as OverlapDetails);
          }
        },
      },
    );
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setOverlap(null);
    submit(false);
  };

  const otherError =
    save.error instanceof ApiError && save.error.code === 'overlap' ? null : save.error;

  return (
    <Dialog title={entry ? 'Eintrag bearbeiten' : 'Eintrag hinzufügen'} onClose={onClose}>
      <form onSubmit={onSubmit} className="form">
        <label>
          Datum
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
        </label>
        <div className="row">
          <label>
            Beginn
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label>
            Ende (leer = läuft)
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
        <label className="check">
          <input type="checkbox" checked={nextDay} onChange={(e) => setNextDay(e.target.checked)} />
          Endet am Folgetag
        </label>
        <label>
          Kategorie
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Titel
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label>
          Jira-ID
          <input
            value={jiraId}
            onChange={(e) => setJiraId(e.target.value)}
            placeholder="PROJ-123"
          />
        </label>
        {invalid && (
          <p className="error" role="alert">
            {invalid}
          </p>
        )}
        <ErrorText error={otherError} />
        {overlap && (
          <div className="overlap" role="alert">
            <p>Der Eintrag überschneidet sich mit anderen Einträgen. Vorschlag:</p>
            <ul>
              {describeProposal(overlap).map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <button type="button" className="primary" onClick={() => submit(true)}>
              Übernehmen
            </button>
          </div>
        )}
        <div className="actions">
          <button type="button" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="primary" disabled={save.isPending}>
            Speichern
          </button>
        </div>
      </form>
    </Dialog>
  );
}
