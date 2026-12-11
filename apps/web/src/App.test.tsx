import { screen } from '@testing-library/react';
import { berlinLocalToUtc as at } from '@wtt/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeApi, makeEntry } from './test/fakeApi';
import { renderApp } from './test/render';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-12-09T09:30:00.000Z'); // Wednesday 10:30 in Berlin
});
afterEach(() => vi.useRealTimers());

describe('login (UC-17)', () => {
  it('shows the login, rejects a wrong password and then opens the day view', async () => {
    const { api } = createFakeApi({ loggedIn: false });
    const { user } = renderApp(api);
    await user.type(await screen.findByLabelText('Benutzername'), 'toni');
    await user.type(screen.getByLabelText('Passwort'), 'falsch');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Benutzername oder Passwort falsch');

    await user.clear(screen.getByLabelText('Passwort'));
    await user.type(screen.getByLabelText('Passwort'), 'richtig');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));
    expect(
      await screen.findByRole('heading', { name: 'Mittwoch, 9. Dezember 2026' }),
    ).toBeInTheDocument();
  });

  it('logs out', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('button', { name: 'Abmelden' }));
    expect(await screen.findByLabelText('Benutzername')).toBeInTheDocument();
  });
});

describe('navigation', () => {
  it('opens the views from the menu', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api);
    await user.click(await screen.findByRole('link', { name: 'Einstellungen' }));
    expect(await screen.findByRole('heading', { name: 'Einstellungen' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Report' }));
    expect(await screen.findByRole('heading', { name: 'Report' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/report/woche/2026-12-09');
  });
});

describe('report (UC-12)', () => {
  it('shows totals and switches the period', async () => {
    const { api } = createFakeApi({
      entries: [makeEntry(at('2026-12-07', '08:00'), at('2026-12-07', '17:00'))],
    });
    const { user } = renderApp(api, '#/report/woche/2026-12-09');
    expect(await screen.findByText('Woche 07.12.2026 – 13.12.2026')).toBeInTheDocument();
    expect(api.report).toHaveBeenCalledWith('2026-12-07', '2026-12-13');
    await user.click(screen.getByRole('button', { name: 'Monat' }));
    expect(await screen.findByText('Dezember 2026')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(await screen.findByText('November 2026')).toBeInTheDocument();
    expect(window.location.hash).toBe('#/report/monat/2026-11-01');
  });
});
