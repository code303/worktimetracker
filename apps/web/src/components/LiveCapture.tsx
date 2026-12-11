// Live start/stop (UC-01, UC-02, UC-06): category, then a recent title — two clicks.

import { useState, type FormEvent } from 'react';
import { CATEGORIES, CATEGORY_LABELS, type Category, type Entry } from '@wtt/shared';
import type { EntryFields } from '../api/api';
import { useApi } from '../api/context';
import { useChange, useRecent } from '../api/queries';
import { formatElapsed } from '../format';
import { useNow } from '../hooks/useNow';
import { describeEntry } from './EntryDialog';
import { ErrorText } from './ui';

function Running({ entry }: { entry: Entry }) {
  const api = useApi();
  const now = useNow();
  const stop = useChange(() => api.stop());
  return (
    <section className="running card" aria-label="Laufender Eintrag">
      <div>
        <span className="running-label">Läuft: {describeEntry(entry)}</span>
        <span className="elapsed">{formatElapsed(now.getTime() - Date.parse(entry.start))}</span>
      </div>
      <button
        type="button"
        className="stop"
        onClick={() => stop.mutate(undefined)}
        disabled={stop.isPending}
      >
        Stopp
      </button>
      <ErrorText error={stop.error} />
    </section>
  );
}

export function LiveCapture({ running }: { running: Entry | null }) {
  const api = useApi();
  const [category, setCategory] = useState<Category | null>(null);
  const [title, setTitle] = useState('');
  const [jiraId, setJiraId] = useState('');
  const recent = useRecent(category);
  const start = useChange((fields: EntryFields) => api.start(fields));

  const startWith = (fields: EntryFields) =>
    start.mutate(fields, {
      onSuccess: () => {
        setCategory(null);
        setTitle('');
        setJiraId('');
      },
    });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (category) startWith({ category, title: title.trim(), jiraId: jiraId.trim() || null });
  };

  // UC-06: for work the title is prefilled with the Jira ID.
  const onJiraChange = (value: string) => {
    if (category === 'arbeit' && (title === '' || title === jiraId)) setTitle(value);
    setJiraId(value);
  };

  return (
    <>
      {running && <Running entry={running} />}
      <section className="card" aria-label="Erfassung starten">
        <div className="categories" role="group" aria-label="Kategorie">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`category ${c}`}
              aria-pressed={category === c}
              onClick={() => setCategory(category === c ? null : c)}
            >
              {CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>
        {category && (
          <>
            {recent.data && recent.data.length > 0 && (
              <ul className="suggestions" aria-label="Zuletzt benutzt">
                {recent.data.map((s) => (
                  <li key={`${s.title}|${s.jiraId ?? ''}`}>
                    <button type="button" onClick={() => startWith({ category, ...s })}>
                      {s.title || '(ohne Titel)'}
                      {s.jiraId && <span className="jira">{s.jiraId}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form className="row" onSubmit={onSubmit}>
              <input
                aria-label="Titel"
                placeholder="Titel"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <input
                aria-label="Jira-ID"
                placeholder="Jira-ID"
                value={jiraId}
                onChange={(e) => onJiraChange(e.target.value)}
              />
              <button type="submit" className="primary" disabled={start.isPending}>
                Start
              </button>
            </form>
          </>
        )}
        <ErrorText error={start.error} />
      </section>
    </>
  );
}
