import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeApi } from '../test/fakeApi';
import { renderApp } from '../test/render';
import { previousMonth } from '@wtt/shared';
import { parseWeeklyTarget } from './Settings';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime('2026-12-09T09:30:00.000Z');
});
afterEach(() => vi.useRealTimers());

describe('settings (UC-10)', () => {
  it('accepts weekly targets in 10-minute steps', () => {
    expect(parseWeeklyTarget('38:30')).toBe(2310);
    expect(parseWeeklyTarget('40')).toBe(2400);
    expect(parseWeeklyTarget('38:45')).toMatch(/10-Minuten/);
    expect(parseWeeklyTarget('viel')).toMatch(/Stunden:Minuten/);
  });

  it('allows only Mondays as "valid from"', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api, '#/einstellungen');
    const validFrom = await screen.findByLabelText('Gültig ab (Montag)');
    const hours = screen.getByLabelText('Stunden pro Woche');
    await user.type(validFrom, '2026-12-15');
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(screen.getByRole('alert')).toHaveTextContent('„Gültig ab“ muss ein Montag sein');

    await user.clear(validFrom);
    await user.type(validFrom, '2026-12-14');
    await user.clear(hours);
    await user.type(hours, '38:30');
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(api.createTargetHours).toHaveBeenCalledWith({
      validFrom: '2026-12-14',
      weeklyTargetMinutes: 2310,
    });
    expect(await screen.findByText(/ab 14\.12\.2026: 38:30 h pro Woche/)).toBeInTheDocument();
  });

  it('saves the time account start with a negative balance', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api, '#/einstellungen');
    const balance = await screen.findByLabelText('Startsaldo (±h:mm)');
    await user.clear(balance);
    await user.type(balance, '-1:30');
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(api.updateSettings).toHaveBeenCalledWith(
      expect.objectContaining({ balanceStartMinutes: -90 }),
    );
  });
});

describe('absences (UC-07)', () => {
  it('previews a period without weekends and holidays and marks it', async () => {
    const { api } = createFakeApi();
    const { user } = renderApp(api, '#/abwesenheiten');
    const [from, to] = [await screen.findByLabelText('Von'), screen.getByLabelText('Bis')];
    await user.clear(to);
    await user.type(to, '2027-01-04');
    await user.clear(from);
    await user.type(from, '2026-12-21');
    expect(
      screen.getByText(/9 Tage werden markiert \(24\.\/31\.12\. als halbe Tage\)/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Markieren' }));
    expect(api.absenceRange).toHaveBeenCalledWith({
      from: '2026-12-21',
      to: '2027-01-04',
      type: 'urlaub',
    });
  });
});

describe('export (UC-14)', () => {
  it('links the previous month by default and a free period on request', async () => {
    expect(previousMonth('2026-01-15')).toBe('2025-12');
    const { api } = createFakeApi();
    const { user } = renderApp(api, '#/export');
    const link = await screen.findByRole('link', { name: 'CSV herunterladen' });
    expect(link).toHaveAttribute('href', '/api/export.csv?from=2026-11-01&to=2026-11-30');
    await user.click(screen.getByRole('button', { name: 'Zeitraum' }));
    expect(screen.getByRole('link', { name: 'CSV herunterladen' })).toHaveAttribute(
      'href',
      '/api/export.csv?from=2026-11-01&to=2026-12-09',
    );
  });
});
