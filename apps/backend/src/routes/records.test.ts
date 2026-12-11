import type { Absence, TargetHours } from '@wtt/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { setup, type Harness } from '../test/setup';

let h: Harness;
afterEach(async () => h.close());

const absences = async (from = '2026-12-01', to = '2027-01-31') =>
  (await h.api('GET', `/api/absences?from=${from}&to=${to}`)).json<Absence[]>();

describe('absences (UC-07)', () => {
  it('marks a day and replaces an existing mark on that day', async () => {
    h = await setup();
    const first = await h.api('POST', '/api/absences', {
      date: '2026-12-09',
      type: 'urlaub',
      halfDay: false,
    });
    expect(first.statusCode).toBe(201);
    const second = await h.api('POST', '/api/absences', {
      date: '2026-12-09',
      type: 'krank',
      halfDay: true,
    });
    expect((await absences()).map((a) => [a.date, a.type, a.halfDay])).toEqual([
      ['2026-12-09', 'krank', true],
    ]);
    const id = second.json<Absence>().id;
    expect(
      (
        await h.api('POST', '/api/absences', {
          id,
          date: '2026-12-10',
          type: 'urlaub',
          halfDay: false,
        })
      ).statusCode,
    ).toBe(409);
  });

  it('marks a period, skipping weekends and holidays', async () => {
    h = await setup();
    const response = await h.api('POST', '/api/absences/range', {
      from: '2026-12-21',
      to: '2027-01-04',
      type: 'urlaub',
    });
    expect(response.statusCode).toBe(201);
    expect((await absences()).map((a) => `${a.date}${a.halfDay ? ' ½' : ''}`)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24 ½',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31 ½',
      '2027-01-04',
    ]);
    expect(
      (
        await h.api('POST', '/api/absences/range', {
          from: '2027-01-04',
          to: '2027-01-01',
          type: 'urlaub',
        })
      ).statusCode,
    ).toBe(400);
  });

  it('changes and removes a mark', async () => {
    h = await setup();
    const a = (
      await h.api('POST', '/api/absences', { date: '2026-12-09', type: 'urlaub', halfDay: false })
    ).json<Absence>();
    const changed = await h.api('PUT', `/api/absences/${a.id}`, {
      date: '2026-12-10',
      type: 'urlaub',
      halfDay: true,
    });
    expect(changed.json()).toMatchObject({ date: '2026-12-10', halfDay: true });
    expect((await h.api('DELETE', `/api/absences/${a.id}`)).statusCode).toBe(204);
    expect(await absences()).toEqual([]);
    expect((await h.api('DELETE', `/api/absences/${a.id}`)).statusCode).toBe(404);
    expect(
      (
        await h.api('PUT', `/api/absences/${a.id}`, {
          date: '2026-12-10',
          type: 'urlaub',
          halfDay: true,
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (await h.api('POST', '/api/absences', { date: '2026-02-30', type: 'urlaub', halfDay: false }))
        .statusCode,
    ).toBe(400);
  });
});

describe('target hours and settings (UC-10)', () => {
  it('accepts only Mondays and replaces a value for the same Monday', async () => {
    h = await setup();
    expect(
      (
        await h.api('POST', '/api/target-hours', {
          validFrom: '2026-12-08',
          weeklyTargetMinutes: 1800,
        })
      ).statusCode,
    ).toBe(400);
    await h.api('POST', '/api/target-hours', {
      validFrom: '2026-12-14',
      weeklyTargetMinutes: 1800,
    });
    const second = (
      await h.api('POST', '/api/target-hours', {
        validFrom: '2026-12-14',
        weeklyTargetMinutes: 1200,
      })
    ).json<TargetHours>();
    expect(
      (await h.api('GET', '/api/target-hours'))
        .json<TargetHours[]>()
        .map((t) => t.weeklyTargetMinutes),
    ).toEqual([1200]);
    expect(
      (
        await h.api('POST', '/api/target-hours', {
          id: second.id,
          validFrom: '2027-01-04',
          weeklyTargetMinutes: 1200,
        })
      ).statusCode,
    ).toBe(409);

    const changed = await h.api('PUT', `/api/target-hours/${second.id}`, {
      validFrom: '2026-12-14',
      weeklyTargetMinutes: 2310,
    });
    expect(changed.json()).toMatchObject({ weeklyTargetMinutes: 2310 });
    expect((await h.api('DELETE', `/api/target-hours/${second.id}`)).statusCode).toBe(204);
    expect((await h.api('GET', '/api/target-hours')).json()).toEqual([]);
    expect((await h.api('DELETE', `/api/target-hours/${second.id}`)).statusCode).toBe(404);
    expect(
      (
        await h.api('PUT', `/api/target-hours/${second.id}`, {
          validFrom: '2026-12-14',
          weeklyTargetMinutes: 2400,
        })
      ).statusCode,
    ).toBe(404);
  });

  it('updates the settings', async () => {
    h = await setup();
    const body = {
      balanceStartDate: '2026-12-01',
      balanceStartMinutes: -90,
      reminderAfterMinutes: 540,
      reminderAtTime: '18:30',
    };
    expect((await h.api('PUT', '/api/settings', body)).json()).toMatchObject(body);
    expect((await h.api('GET', '/api/settings')).json()).toMatchObject(body);
    expect(
      (await h.api('PUT', '/api/settings', { ...body, reminderAtTime: '25:00' })).statusCode,
    ).toBe(400);
  });
});
