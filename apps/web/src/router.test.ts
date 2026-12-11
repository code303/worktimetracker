import { describe, expect, it } from 'vitest';
import { parseRoute, routeToHash } from './router';

describe('router', () => {
  it('maps hashes to views and back', () => {
    const cases = [
      '#/tag/2026-12-09',
      '#/report/monat/2026-12-01',
      '#/abwesenheiten',
      '#/einstellungen',
      '#/export',
    ];
    for (const hash of cases) expect(routeToHash(parseRoute(hash))).toBe(hash);
  });

  it('falls back to today and sensible defaults', () => {
    expect(parseRoute('')).toMatchObject({ view: 'day' });
    expect(parseRoute('#/tag/kaputt')).toMatchObject({ view: 'day' });
    expect(parseRoute('#/report/jahr/2026-12-09')).toEqual({
      view: 'report',
      period: 'woche',
      date: '2026-12-09',
    });
  });
});
