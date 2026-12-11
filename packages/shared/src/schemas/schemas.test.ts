import { describe, expect, it } from 'vitest';
import { absence, entry, target, T0, uuid } from '../test-utils';
import { absenceSchema } from './absence';
import { entrySchema } from './entry';
import { settingsSchema } from './settings';
import { syncRequestSchema, syncResponseSchema } from './sync';
import { targetHoursSchema } from './targetHours';

const settings = {
  balanceStartDate: '2026-12-07',
  balanceStartMinutes: -90,
  reminderAfterMinutes: 600,
  reminderAtTime: '19:00',
  updatedAt: T0,
};

describe('entrySchema', () => {
  it('accepts finished and running entries', () => {
    expect(entrySchema.safeParse(entry('2026-12-09', '08:00', '09:00')).success).toBe(true);
    expect(
      entrySchema.safeParse(entry('2026-12-09', '08:00', null, { jiraId: 'PROJ-1' })).success,
    ).toBe(true);
  });

  it('rejects an end not after the start', () => {
    const result = entrySchema.safeParse(entry('2026-12-09', '09:00', '09:00'));
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['end']);
  });

  it('requires minute precision, UTC and a known category', () => {
    const base = entry('2026-12-09', '08:00', '09:00');
    expect(entrySchema.safeParse({ ...base, start: '2026-12-09T07:00:30.000Z' }).success).toBe(
      false,
    );
    expect(entrySchema.safeParse({ ...base, start: '2026-12-09T08:00:00+01:00' }).success).toBe(
      false,
    );
    expect(entrySchema.safeParse({ ...base, category: 'urlaub' }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, id: 'abc' }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, jiraId: '' }).success).toBe(false);
  });
});

describe('absenceSchema', () => {
  it('validates date and type', () => {
    expect(absenceSchema.safeParse(absence('2026-12-09')).success).toBe(true);
    expect(absenceSchema.safeParse(absence('2026-02-30')).success).toBe(false);
    expect(absenceSchema.safeParse({ ...absence('2026-12-09'), type: 'feiertag' }).success).toBe(
      false,
    );
  });
});

describe('targetHoursSchema', () => {
  it('requires a Monday and a multiple of 10 minutes', () => {
    expect(targetHoursSchema.safeParse(target('2026-12-07', 40)).success).toBe(true);
    expect(targetHoursSchema.safeParse(target('2026-12-07', 38.5)).success).toBe(true);
    expect(targetHoursSchema.safeParse(target('2026-12-08', 40)).success).toBe(false);
    expect(
      targetHoursSchema.safeParse({ ...target('2026-12-07', 40), weeklyTargetMinutes: 2325 })
        .success,
    ).toBe(false);
    expect(
      targetHoursSchema.safeParse({ ...target('2026-12-07', 40), weeklyTargetMinutes: -10 })
        .success,
    ).toBe(false);
  });
});

describe('settingsSchema', () => {
  it('validates the settings record', () => {
    expect(settingsSchema.safeParse(settings).success).toBe(true);
    expect(settingsSchema.safeParse({ ...settings, reminderAtTime: '7 Uhr' }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...settings, reminderAfterMinutes: 0 }).success).toBe(false);
  });
});

describe('sync schemas', () => {
  it('accept a request and a response with server revisions', () => {
    const e = entry('2026-12-09', '08:00', '09:00');
    expect(
      syncRequestSchema.safeParse({
        since: 0,
        changes: { entries: [e], absences: [], targetHours: [], settings: null },
      }).success,
    ).toBe(true);
    expect(
      syncResponseSchema.safeParse({
        cursor: 7,
        serverTime: T0,
        changes: {
          entries: [{ ...e, serverRev: 5 }],
          absences: [{ ...absence('2026-12-10'), serverRev: 6 }],
          targetHours: [],
          settings: { ...settings, serverRev: 7 },
        },
        adjustedEntryIds: [uuid()],
      }).success,
    ).toBe(true);
  });

  it('rejects rows without a server revision in the response', () => {
    const result = syncResponseSchema.safeParse({
      cursor: 1,
      serverTime: T0,
      changes: {
        entries: [entry('2026-12-09', '08:00', '09:00')],
        absences: [],
        targetHours: [],
        settings: null,
      },
      adjustedEntryIds: [],
    });
    expect(result.success).toBe(false);
  });
});
