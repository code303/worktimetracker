// POST /api/sync (UC-15, UC-16).

import type { FastifyInstance } from 'fastify';
import { syncRequestSchema } from '@wtt/shared';
import type { AppContext } from '../context';
import { parse } from '../errors';
import { sync } from '../services/sync';

export function syncRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.post('/api/sync', { bodyLimit: 10 * 1024 * 1024 }, (request) =>
    sync(ctx.db, parse(syncRequestSchema, request.body), ctx.now()),
  );
}
