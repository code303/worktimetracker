import { screen, within } from '@testing-library/react';
import { berlinLocalToUtc as at } from '@wtt/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeApi, makeEntry } from '../test/fakeApi';
import { renderApp } from '../test/render';

const D = '2026-12-09';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-12-09T09:30:00.000Z'); // Wednesday 10:30 in Berlin
});
afterEach(() => vi.useRealTimers());

function tile(label: string): string | null {
  const labelEl = screen.getAllByText(label, { selector: '.tile-label' })[0];
  return labelEl?.nextElementSibling?.textContent ?? null;
}

describe('day view (UC-11)', () => {
  it('lists the entries and totals including the running entry', async () => {
    const { api } = createFakeApi({
      entries: [
        makeEntry(at(D, '07:00'), at(D, '08:00'), { title: 'Mails', category: 'organisation' }),
        makeEntry(at(D, '08:00'), null, { title: 'PROJ-1 Login', jiraId: 'PROJ-1' }),
      ],
    });
    renderApp(api);
    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(within(table).getByText('08:00–läuft')).toBeInTheDocument();
    expect(screen.getByText(/Läuft: Arbeit „PROJ-1 Login“/)).toBeInTheDocument();
    expect(tile('Ist')).toBe('3:30'); // 1:00 + 2:30 running
    expect(tile('Soll')).toBe('8:00');
    expect(tile('Differenz')).toBe('-4:30');
  });

  it('starts with a recent title in two clicks and stops', async () => {
    const { api } = createFakeApi({
      entries: [
        makeEntry(at('2026-12-08', '08:00'), at('2026-12-08', '12:00'), {
          title: 'PROJ-7 Export',
          jiraId: 'PROJ-7',
        }),
      ],
    });
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Arbeit' }));
    await user.click(await screen.findByRole('button', { name: /PROJ-7 Export/ }));
    expect(api.start).toHaveBeenCalledWith({
      category: 'arbeit',
      title: 'PROJ-7 Export',
      jiraId: 'PROJ-7',
    });
    await user.click(await screen.findByRole('button', { name: 'Stopp' }));
    expect(api.stop).toHaveBeenCalled();
  });

  it('prefills the title with the Jira ID for work (UC-06)', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Arbeit' }));
    await user.type(screen.getByLabelText('Jira-ID'), 'PROJ-9');
    expect(screen.getByLabelText('Titel')).toHaveValue('PROJ-9');
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(api.start).toHaveBeenCalledWith({
      category: 'arbeit',
      title: 'PROJ-9',
      jiraId: 'PROJ-9',
    });
  });

  it('pages between days and marks holidays', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api, '#/tag/2026-12-24');
    expect(await screen.findByText('Feiertag: Heiligabend (halber Tag)')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }));
    expect(await screen.findByText('Feiertag: 1. Weihnachtsfeiertag')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/tag/2026-12-25');
  });

  it('marks and removes an absence (UC-07)', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Urlaub ½' }));
    expect(api.createAbsence).toHaveBeenCalledWith({ date: D, type: 'urlaub', halfDay: true });
    expect(await screen.findByText(/Urlaub \(halber Tag\)/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Entfernen' }));
    expect(await screen.findByRole('button', { name: 'Urlaub ½' })).toBeInTheDocument();
  });

  it('deletes an entry after confirming', async () => {
    const { api, state } = createFakeApi({ entries: [makeEntry(at(D, '07:00'), at(D, '08:00'))] });
    const { user } = renderApp(api);
    await user.click(await screen.findByText('Löschen'));
    await user.click(screen.getByRole('button', { name: 'Wirklich löschen' }));
    expect(api.deleteEntry).toHaveBeenCalledWith(state.entries[0]?.id);
    expect(await screen.findByText('Keine Einträge.')).toBeInTheDocument();
  });
});

describe('entry dialog (UC-04, UC-05)', () => {
  it('validates the times', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Eintrag hinzufügen' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Beginn'), '10:00');
    await user.type(within(dialog).getByLabelText(/^Ende\b/), '09:00');
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Das Ende muss nach dem Beginn liegen',
    );
    expect(api.createEntry).not.toHaveBeenCalled();
  });

  it('shows the overlap proposal and applies it after confirmation', async () => {
    const { api, state } = createFakeApi({
      entries: [makeEntry(at(D, '08:00'), at(D, '16:00'), { title: 'Doku' })],
    });
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Eintrag hinzufügen' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Beginn'), '12:00');
    await user.type(within(dialog).getByLabelText(/^Ende\b/), '12:30');
    await user.selectOptions(within(dialog).getByLabelText('Kategorie'), 'pause');
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(
      await within(dialog).findByText('Arbeit „Doku“ (08:00–16:00) wird geteilt'),
    ).toBeInTheDocument();
    expect(state.entries).toHaveLength(1);

    await user.click(within(dialog).getByRole('button', { name: 'Übernehmen' }));
    expect(api.createEntry).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'pause' }),
      true,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(state.entries.filter((e) => e.deletedAt === null)).toHaveLength(3);
  });

  it('saves an entry across midnight', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Eintrag hinzufügen' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Beginn'), '22:00');
    await user.type(within(dialog).getByLabelText(/^Ende\b/), '02:00');
    await user.click(within(dialog).getByLabelText('Endet am Folgetag'));
    await user.type(within(dialog).getByLabelText('Jira-ID'), ' PROJ-3 ');
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(api.createEntry).toHaveBeenCalledWith(
      {
        start: at(D, '22:00'),
        end: at('2026-12-10', '02:00'),
        category: 'arbeit',
        title: '',
        jiraId: 'PROJ-3',
      },
      false,
    );
  });

  it('edits an existing entry', async () => {
    const { api, state } = createFakeApi({
      entries: [makeEntry(at(D, '07:00'), at(D, '08:00'), { title: 'Alt' })],
    });
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Bearbeiten' }));
    const dialog = screen.getByRole('dialog', { name: 'Eintrag bearbeiten' });
    expect(within(dialog).getByLabelText('Beginn')).toHaveValue('07:00');
    await user.clear(within(dialog).getByLabelText('Titel'));
    await user.type(within(dialog).getByLabelText('Titel'), 'Neu');
    await user.click(within(dialog).getByRole('button', { name: 'Speichern' }));
    expect(api.updateEntry).toHaveBeenCalledWith(
      state.entries[0]?.id,
      expect.objectContaining({ title: 'Neu' }),
      false,
    );
  });
});
