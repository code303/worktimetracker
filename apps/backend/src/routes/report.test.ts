import { berlinLocalToUtc as at } from '@wtt/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { setup, type Harness } from '../test/setup';

let h: Harness;
afterEach(async () => h.close());

const work = (
  date: string,
  from: string,
  to: string | null,
  category = 'arbeit',
  title = 'Aufgabe',
) =>
  h.api('POST', '/api/entries', {
    start: at(date, from),
    end: to === null ? null : at(date, to),
    category,
    title,
  });

describe('report (UC-12, UC-13)', () => {
  it('sums a week with a holiday and absences', async () => {
    h = await setup('2026-11-20T15:00:00.000Z');
    await work('2026-11-16', '08:00', '16:30');
    await work('2026-11-17', '08:00', '12:00', 'meeting');
    await h.api('POST', '/api/absences', { date: '2026-11-19', type: 'urlaub', halfDay: false });
    const report = (await h.api('GET', '/api/report?from=2026-11-16&to=2026-11-22')).json<
      Record<string, unknown>
    >();
    expect(report).toMatchObject({
      target: 2400,
      worked: 510 + 240,
      holidayCredit: 480,
      absenceCredit: 480,
      actual: 1710,
      diff: -690,
      categories: { arbeit: 510, meeting: 240, organisation: 0, pause: 0 },
    });
    expect(report.days).toHaveLength(7);
  });

  it('applies a target change from its Monday on', async () => {
    h = await setup();
    await h.api('POST', '/api/target-hours', {
      validFrom: '2026-12-14',
      weeklyTargetMinutes: 1800,
    });
    const report = (await h.api('GET', '/api/report?from=2026-12-07&to=2026-12-20')).json<{
      target: number;
    }>();
    expect(report.target).toBe(2400 + 1800);
  });
});

describe('time account (UC-09)', () => {
  it('counts up to yesterday and shows today separately', async () => {
    h = await setup('2026-12-09T09:00:00.000Z'); // Wednesday 10:00
    await h.api('PUT', '/api/settings', {
      balanceStartDate: '2026-12-07',
      balanceStartMinutes: 60,
      reminderAfterMinutes: 600,
      reminderAtTime: '19:00',
    });
    await work('2026-12-04', '08:00', '18:00'); // before the start date
    await work('2026-12-07', '08:00', '16:00');
    await work('2026-12-08', '08:00', '17:00');
    await work('2026-12-09', '08:00', null);
    const account = (await h.api('GET', '/api/account')).json<Record<string, unknown>>();
    expect(account).toMatchObject({
      balance: 120,
      today: { date: '2026-12-09', worked: 120, target: 480 },
    });
  });

  it('starts with the starting balance when the account starts in the future', async () => {
    h = await setup();
    await h.api('PUT', '/api/settings', {
      balanceStartDate: '2027-01-04',
      balanceStartMinutes: -30,
      reminderAfterMinutes: 600,
      reminderAtTime: '19:00',
    });
    expect((await h.api('GET', '/api/account')).json()).toMatchObject({ balance: -30 });
  });
});

describe('CSV export (UC-14)', () => {
  it('downloads an Excel-compatible file', async () => {
    h = await setup();
    await work('2026-12-23', '08:00', '15:30', 'arbeit', 'PROJ-123 Login');
    await h.api('POST', '/api/absences', { date: '2026-12-24', type: 'urlaub', halfDay: true });
    const response = await h.api('GET', '/api/export.csv?from=2026-12-23&to=2026-12-25');
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="arbeitszeit_2026-12-23_2026-12-25.csv"',
    );
    expect(response.rawPayload.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(response.body.slice(1).split('\r\n')).toEqual([
      'Startzeit;Endzeit;Dauer;Kategorie;Titel;Jira-ID',
      '23.12.2026 08:00;23.12.2026 15:30;7,50;Arbeit;PROJ-123 Login;',
      '24.12.2026;;4,00;Feiertag;Heiligabend;',
      '24.12.2026;;4,00;Urlaub;;',
      '25.12.2026;;8,00;Feiertag;1. Weihnachtsfeiertag;',
      '',
    ]);
  });

  it('requires a valid range', async () => {
    h = await setup();
    expect((await h.api('GET', '/api/export.csv?from=2026-12-31&to=2026-12-01')).statusCode).toBe(
      400,
    );
    expect((await h.api('GET', '/api/export.csv')).statusCode).toBe(400);
  });
});
