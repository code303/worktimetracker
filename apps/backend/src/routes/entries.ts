// Time entries: live start/stop, manual entries, editing and deleting (UC-01 to UC-06, UC-11).

import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  categorySchema,
  instantSchema,
  recentTitles,
  truncateToMinute,
  type Entry,
} from '@wtt/shared';
import { z } from 'zod';
import type { AppContext } from '../context';
import { HttpError, notFound, parse } from '../errors';
import {
  getEntry,
  listEntries,
  recentEntries,
  runningEntry,
  saveEntry,
  saveWithOverlapCheck,
} from '../services/entries';
import { idParams, rangeQuery, resolveQuery } from './common';

const fieldsSchema = z.object({
  category: categorySchema,
  title: z.string().default(''),
  jiraId: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() ? v.trim() : null)),
});

const entryInput = fieldsSchema.extend({
  id: z.uuid().optional(),
  start: instantSchema,
  end: instantSchema.nullable(),
});

const entryUpdate = entryInput.omit({ id: true });

export function entryRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx;

  app.get('/api/entries', (request) => {
    const { from, to } = parse(rangeQuery, request.query);
    return listEntries(db, from, to);
  });

  // The running entry may have started on an earlier day, so the day list alone is not enough.
  app.get('/api/entries/running', () => ({ entry: runningEntry(db) ?? null }));

  app.get('/api/entries/recent', (request) => {
    const { category } = parse(z.object({ category: categorySchema }), request.query);
    return recentTitles(recentEntries(db, category), category);
  });

  // UC-01: a running entry is stopped seamlessly when a new one starts.
  app.post('/api/entries/start', (request, reply) => {
    const fields = parse(fieldsSchema, request.body);
    const now = ctx.now();
    const candidate: Entry = {
      ...fields,
      id: randomUUID(),
      start: truncateToMinute(now),
      end: null,
      updatedAt: now.toISOString(),
      deletedAt: null,
    };
    const result = saveWithOverlapCheck(db, candidate, {
      now,
      resolve: false,
      autoResolve: (conflicts) => conflicts.every((e) => e.end === null),
    });
    return reply.status(201).send(result);
  });

  // UC-02: an entry stopped in the minute it started has no duration and is removed.
  app.post('/api/entries/stop', () => {
    const now = ctx.now();
    return db.transaction((tx) => {
      const running = runningEntry(tx);
      if (!running) throw new HttpError(409, 'not_running', 'Es läuft kein Eintrag');
      const end = truncateToMinute(now);
      const stopped: Entry =
        Date.parse(end) > Date.parse(running.start)
          ? { ...running, end, updatedAt: now.toISOString() }
          : { ...running, deletedAt: now.toISOString(), updatedAt: now.toISOString() };
      saveEntry(tx, stopped);
      return { entry: stopped };
    });
  });

  app.post('/api/entries', (request, reply) => {
    const input = parse(entryInput, request.body);
    const { resolve } = parse(resolveQuery, request.query);
    const now = ctx.now();
    const id = input.id ?? randomUUID();
    if (getEntry(db, id)) throw new HttpError(409, 'exists', 'Eintrag existiert bereits');
    const candidate: Entry = { ...input, id, updatedAt: now.toISOString(), deletedAt: null };
    const result = saveWithOverlapCheck(db, candidate, { now, resolve: resolve === 'true' });
    return reply.status(201).send(result);
  });

  app.put('/api/entries/:id', (request) => {
    const { id } = parse(idParams, request.params);
    const input = parse(entryUpdate, request.body);
    const { resolve } = parse(resolveQuery, request.query);
    const existing = getEntry(db, id);
    if (!existing || existing.deletedAt !== null) throw notFound();
    const now = ctx.now();
    const candidate: Entry = { ...existing, ...input, updatedAt: now.toISOString() };
    return saveWithOverlapCheck(db, candidate, { now, resolve: resolve === 'true' });
  });

  app.delete('/api/entries/:id', (request, reply) => {
    const { id } = parse(idParams, request.params);
    const now = ctx.now().toISOString();
    db.transaction((tx) => {
      const existing = getEntry(tx, id);
      if (!existing || existing.deletedAt !== null) throw notFound();
      saveEntry(tx, { ...existing, deletedAt: now, updatedAt: now });
    });
    return reply.status(204).send();
  });
}
