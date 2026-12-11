import { describe, expect, it } from 'vitest';
import { absence, at, entry, target } from '../test-utils';
import { countedMinutes, daySummary, type CalcInput } from './day';

const NOW = '2026-12-31T23:00:00.000Z';

function input(partial: Partial<CalcInput>): CalcInput {
  return { entries: [], absences: [], targetHistory: [], now: NOW, ...partial };
}

describe('daySummary', () => {
  it('sums work without breaks', () => {
    const day = daySummary(
      '2026-12-09',
      input({
        entries: [
          entry('2026-12-09', '08:00', '12:00', { category: 'organisation' }),
          entry('2026-12-09', '12:00', '12:30', { category: 'pause' }),
          entry('2026-12-09', '12:30', '14:00', { category: 'meeting' }),
          entry('2026-12-09', '14:00', '16:30', { category: 'arbeit' }),
        ],
      }),
    );
    expect(day).toMatchObject({ target: 480, worked: 480, actual: 480, diff: 0 });
    expect(day.holiday).toBeUndefined();
    expect(day.absences).toEqual([]);
  });

  it('ignores deleted entries and entries of other days', () => {
    const day = daySummary(
      '2026-12-09',
      input({
        entries: [
          entry('2026-12-09', '08:00', '09:00', { deletedAt: NOW }),
          entry('2026-12-08', '08:00', '09:00'),
        ],
      }),
    );
    expect(day.worked).toBe(0);
    expect(day.diff).toBe(-480);
  });

  it('counts a running entry up to now', () => {
    const running = entry('2026-12-09', '08:00', null);
    expect(
      daySummary('2026-12-09', input({ entries: [running], now: at('2026-12-09', '10:15') }))
        .worked,
    ).toBe(135);
    expect(countedMinutes(running, at('2026-12-09', '07:00'))).toBe(0);
  });

  it('counts an entry across midnight to its start day', () => {
    const entries = [entry('2026-12-09', '22:00', '+1 02:00')];
    expect(daySummary('2026-12-09', input({ entries })).worked).toBe(240);
    expect(daySummary('2026-12-10', input({ entries })).worked).toBe(0);
  });

  it('counts real minutes across the clock changes', () => {
    // Spring: the night is one hour shorter, autumn one hour longer. Both are Saturdays.
    const spring = daySummary(
      '2026-03-28',
      input({ entries: [entry('2026-03-28', '22:00', '+1 06:00')] }),
    );
    expect(spring).toMatchObject({ target: 0, worked: 420, diff: 420 });
    const autumn = daySummary(
      '2026-10-24',
      input({ entries: [entry('2026-10-24', '22:00', '+1 06:00')] }),
    );
    expect(autumn.worked).toBe(540);
  });

  it('counts work at weekends as extra time', () => {
    const day = daySummary(
      '2026-12-12',
      input({ entries: [entry('2026-12-12', '10:00', '12:00')] }),
    );
    expect(day).toMatchObject({ target: 0, worked: 120, actual: 120, diff: 120 });
  });

  describe('holidays', () => {
    it('credit the daily target on a working day', () => {
      const day = daySummary('2026-12-25', input({}));
      expect(day).toMatchObject({ target: 480, holidayCredit: 480, actual: 480, diff: 0 });
      expect(day.holiday?.name).toBe('1. Weihnachtsfeiertag');
    });

    it('add work on a holiday as extra time', () => {
      const day = daySummary(
        '2026-12-25',
        input({ entries: [entry('2026-12-25', '10:00', '11:00')] }),
      );
      expect(day).toMatchObject({ actual: 540, diff: 60 });
    });

    it('credit nothing at weekends', () => {
      // Reformation Day 2026 is a Saturday
      const day = daySummary('2026-10-31', input({}));
      expect(day).toMatchObject({ target: 0, holidayCredit: 0, diff: 0 });
      expect(day.holiday?.name).toBe('Reformationstag');
    });

    it('credit half the target on 24 and 31 December', () => {
      expect(daySummary('2026-12-24', input({}))).toMatchObject({ holidayCredit: 240, diff: -240 });
      expect(daySummary('2026-12-31', input({}))).toMatchObject({ holidayCredit: 240, diff: -240 });
      const worked = daySummary(
        '2026-12-24',
        input({ entries: [entry('2026-12-24', '08:00', '12:00')] }),
      );
      expect(worked.diff).toBe(0);
      expect(daySummary('2028-12-24', input({})).holidayCredit).toBe(0); // Sunday
    });

    it('follow a part-time target', () => {
      const targetHistory = [target('2026-01-05', 30)];
      expect(daySummary('2026-12-25', input({ targetHistory })).holidayCredit).toBe(360);
      expect(daySummary('2026-12-24', input({ targetHistory })).holidayCredit).toBe(180);
    });
  });

  describe('absences', () => {
    it('credit the daily target, or half of it', () => {
      expect(daySummary('2026-12-09', input({ absences: [absence('2026-12-09')] }))).toMatchObject({
        absenceCredit: 480,
        diff: 0,
      });
      const half = daySummary(
        '2026-12-09',
        input({ absences: [absence('2026-12-09', { halfDay: true, type: 'krank' })] }),
      );
      expect(half).toMatchObject({ absenceCredit: 240, diff: -240 });
      expect(half.absences).toEqual([{ type: 'krank', halfDay: true, credit: 240 }]);
    });

    it('use half of a part-time target', () => {
      const targetHistory = [target('2026-01-05', 38.5)];
      const day = daySummary(
        '2026-12-09',
        input({ targetHistory, absences: [absence('2026-12-09', { halfDay: true })] }),
      );
      expect(day).toMatchObject({ target: 462, absenceCredit: 231 });
    });

    it('ignore deleted absences', () => {
      const day = daySummary(
        '2026-12-09',
        input({ absences: [absence('2026-12-09', { deletedAt: NOW })] }),
      );
      expect(day.absenceCredit).toBe(0);
    });

    it('add work on an absence day as extra time', () => {
      const day = daySummary(
        '2026-12-09',
        input({
          absences: [absence('2026-12-09')],
          entries: [entry('2026-12-09', '09:00', '10:00')],
        }),
      );
      expect(day).toMatchObject({ actual: 540, diff: 60 });
    });

    describe('are capped at the daily target together with holidays', () => {
      it('no effect on a full holiday', () => {
        const day = daySummary('2026-12-25', input({ absences: [absence('2026-12-25')] }));
        expect(day).toMatchObject({ holidayCredit: 480, absenceCredit: 0, actual: 480, diff: 0 });
        expect(day.absences).toEqual([{ type: 'urlaub', halfDay: false, credit: 0 }]);
      });

      it('no effect at weekends', () => {
        const day = daySummary('2026-12-12', input({ absences: [absence('2026-12-12')] }));
        expect(day).toMatchObject({ absenceCredit: 0, diff: 0 });
      });

      it('a whole day on 24 December fills up only the other half', () => {
        const day = daySummary('2026-12-24', input({ absences: [absence('2026-12-24')] }));
        expect(day).toMatchObject({ holidayCredit: 240, absenceCredit: 240, actual: 480, diff: 0 });
      });

      it('a half day on 31 December completes the day', () => {
        const day = daySummary(
          '2026-12-31',
          input({ absences: [absence('2026-12-31', { halfDay: true })] }),
        );
        expect(day).toMatchObject({ holidayCredit: 240, absenceCredit: 240, diff: 0 });
      });

      it('two absences on one day', () => {
        const halves = daySummary(
          '2026-12-09',
          input({
            absences: [
              absence('2026-12-09', { halfDay: true }),
              absence('2026-12-09', { halfDay: true, type: 'krank' }),
            ],
          }),
        );
        expect(halves).toMatchObject({ absenceCredit: 480, diff: 0 });
        const doubled = daySummary(
          '2026-12-09',
          input({ absences: [absence('2026-12-09'), absence('2026-12-09')] }),
        );
        expect(doubled.absenceCredit).toBe(480);
      });
    });
  });
});
