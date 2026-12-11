import { describe, expect, it } from 'vitest';
import { entry } from '../test-utils';
import { timeAccount } from './balance';
import type { CalcInput } from './day';

const NOW = '2026-12-10T09:00:00.000Z'; // Thursday, 10:00 in Berlin

const input: CalcInput = {
  entries: [
    entry('2026-12-04', '08:00', '18:00'), // before the start date
    entry('2026-12-07', '08:00', '16:00'), // ±0
    entry('2026-12-08', '08:00', '17:00'), // +60
    entry('2026-12-09', '08:00', '15:30'), // −30
    entry('2026-12-10', '08:00', null), // today, running
  ],
  absences: [],
  targetHistory: [],
  now: NOW,
};

describe('timeAccount', () => {
  it('sums from the start date up to yesterday, plus the starting balance', () => {
    const account = timeAccount(
      '2026-12-10',
      { balanceStartDate: '2026-12-07', balanceStartMinutes: 120 },
      input,
    );
    expect(account.balance).toBe(150);
    expect(account.today).toMatchObject({
      date: '2026-12-10',
      worked: 120,
      target: 480,
      diff: -360,
    });
  });

  it('counts only yesterday when the account starts yesterday', () => {
    const account = timeAccount(
      '2026-12-10',
      { balanceStartDate: '2026-12-09', balanceStartMinutes: 0 },
      input,
    );
    expect(account.balance).toBe(-30);
  });

  it('is just the starting balance when the account starts today or later', () => {
    for (const start of ['2026-12-10', '2027-01-04']) {
      const account = timeAccount(
        '2026-12-10',
        { balanceStartDate: start, balanceStartMinutes: -45 },
        input,
      );
      expect(account.balance).toBe(-45);
    }
  });
});
