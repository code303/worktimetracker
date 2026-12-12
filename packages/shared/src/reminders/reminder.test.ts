import { describe, expect, it } from 'vitest';
import { at } from '../test-utils';
import { reminderTimes } from './reminder';

const settings = { reminderAfterMinutes: 600, reminderAtTime: '19:00' };

describe('reminderTimes', () => {
  it('reminds at the time of day and after the duration', () => {
    const start = at('2026-12-09', '08:00');
    expect(reminderTimes(start, settings, start)).toEqual([
      at('2026-12-09', '18:00'),
      at('2026-12-09', '19:00'),
    ]);
  });

  it('orders the time of day first when it comes earlier', () => {
    const start = at('2026-12-09', '12:00');
    expect(reminderTimes(start, settings, start)).toEqual([
      at('2026-12-09', '19:00'),
      at('2026-12-09', '22:00'),
    ]);
  });

  it('uses only the duration when the entry starts at or after the time of day (UC-19.3)', () => {
    for (const time of ['19:00', '20:30']) {
      const start = at('2026-12-09', time);
      expect(reminderTimes(start, settings, start)).toEqual([
        new Date(Date.parse(start) + 600 * 60_000).toISOString(),
      ]);
    }
  });

  it('merges equal times', () => {
    const start = at('2026-12-09', '09:00');
    expect(reminderTimes(start, settings, start)).toEqual([at('2026-12-09', '19:00')]);
  });

  it('drops times that have passed', () => {
    const start = at('2026-12-09', '08:00');
    expect(reminderTimes(start, settings, at('2026-12-09', '18:30'))).toEqual([
      at('2026-12-09', '19:00'),
    ]);
    expect(reminderTimes(start, settings, at('2026-12-09', '19:00'))).toEqual([]);
  });

  it('works across the clock change', () => {
    const start = at('2026-03-29', '01:00');
    expect(reminderTimes(start, { ...settings, reminderAfterMinutes: 120 }, start)).toEqual([
      '2026-03-29T02:00:00.000Z',
      at('2026-03-29', '19:00'),
    ]);
  });
});
