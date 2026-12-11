// Report (UC-09, UC-12, UC-13) and CSV export (UC-14).

import type { FastifyInstance } from 'fastify';
import {
  buildCsv,
  categoryTotals,
  rangeSummary,
  timeAccount,
  toBerlinDate,
  type IsoDate,
} from '@wtt/shared';
import type { AppContext } from '../context';
import { parse } from '../errors';
import { listEntries } from '../services/entries';
import { ensureSettings, listAbsences, listTargetHours } from '../services/records';
import { rangeQuery } from './common';

export function reportRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx;

  const load = (from: IsoDate, to: IsoDate) => ({
    entries: listEntries(db, from, to),
    absences: listAbsences(db, from, to),
    targetHistory: listTargetHours(db),
  });

  app.get('/api/report', (request) => {
    const { from, to } = parse(rangeQuery, request.query);
    const now = ctx.now().toISOString();
    const data = load(from, to);
    return {
      ...rangeSummary(from, to, { ...data, now }),
      categories: categoryTotals(from, to, data.entries, now),
    };
  });

  app.get('/api/account', () => {
    const now = ctx.now();
    const today = toBerlinDate(now);
    const settings = ensureSettings(db, today, now.toISOString());
    const from = settings.balanceStartDate < today ? settings.balanceStartDate : today;
    return timeAccount(today, settings, { ...load(from, today), now: now.toISOString() });
  });

  app.get('/api/export.csv', (request, reply) => {
    const { from, to } = parse(rangeQuery, request.query);
    const data = load(from, to);
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="arbeitszeit_${from}_${to}.csv"`)
      .send(buildCsv({ from, to, ...data }));
  });
}
