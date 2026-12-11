// Absences (UC-07), target hours and settings (UC-10).

import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import {
  absenceSchema,
  absenceTypeSchema,
  expandAbsenceRange,
  isoDateSchema,
  settingsSchema,
  targetHoursSchema,
  type Absence,
  type TargetHours,
} from '@wtt/shared';
import { z } from 'zod';
import type { AppContext } from '../context';
import { HttpError, notFound, parse } from '../errors';
import {
  getAbsence,
  getSettings,
  getTargetHours,
  listAbsences,
  listTargetHours,
  replaceAbsenceOnDay,
  saveAbsence,
  saveSettings,
  saveTargetHours,
} from '../services/records';
import { idParams, rangeQuery } from './common';

const absenceFields = z.object({
  date: isoDateSchema,
  type: absenceTypeSchema,
  halfDay: z.boolean(),
});
const absenceRange = z
  .object({ from: isoDateSchema, to: isoDateSchema, type: absenceTypeSchema })
  .refine((r) => r.from <= r.to, { message: '„von“ muss vor „bis“ liegen', path: ['to'] });
const targetFields = targetHoursSchema.pick({ validFrom: true, weeklyTargetMinutes: true });
const settingsFields = settingsSchema.omit({ updatedAt: true });

export function recordRoutes(app: FastifyInstance, ctx: AppContext): void {
  const { db } = ctx;
  const nowIso = (): string => ctx.now().toISOString();

  // --- Absences ---

  app.get('/api/absences', (request) => {
    const { from, to } = parse(rangeQuery, request.query);
    return listAbsences(db, from, to);
  });

  app.post('/api/absences', (request, reply) => {
    const input = parse(absenceFields.extend({ id: z.uuid().optional() }), request.body);
    const now = nowIso();
    const absence: Absence = parse(absenceSchema, {
      ...input,
      id: input.id ?? randomUUID(),
      updatedAt: now,
      deletedAt: null,
    });
    db.transaction((tx) => {
      if (getAbsence(tx, absence.id))
        throw new HttpError(409, 'exists', 'Eintrag existiert bereits');
      replaceAbsenceOnDay(tx, absence, now);
    });
    return reply.status(201).send(absence);
  });

  app.post('/api/absences/range', (request, reply) => {
    const { from, to, type } = parse(absenceRange, request.body);
    const now = nowIso();
    const created: Absence[] = expandAbsenceRange(from, to).map((day) => ({
      id: randomUUID(),
      date: day.date,
      type,
      halfDay: day.halfDay,
      updatedAt: now,
      deletedAt: null,
    }));
    db.transaction((tx) => {
      for (const absence of created) replaceAbsenceOnDay(tx, absence, now);
    });
    return reply.status(201).send(created);
  });

  app.put('/api/absences/:id', (request) => {
    const { id } = parse(idParams, request.params);
    const input = parse(absenceFields, request.body);
    const now = nowIso();
    return db.transaction((tx) => {
      const existing = getAbsence(tx, id);
      if (!existing || existing.deletedAt !== null) throw notFound();
      const absence: Absence = { ...existing, ...input, updatedAt: now };
      replaceAbsenceOnDay(tx, absence, now);
      return absence;
    });
  });

  app.delete('/api/absences/:id', (request, reply) => {
    const { id } = parse(idParams, request.params);
    const now = nowIso();
    db.transaction((tx) => {
      const existing = getAbsence(tx, id);
      if (!existing || existing.deletedAt !== null) throw notFound();
      saveAbsence(tx, { ...existing, deletedAt: now, updatedAt: now });
    });
    return reply.status(204).send();
  });

  // --- Target hours ---

  app.get('/api/target-hours', () => listTargetHours(db));

  // A second value for the same Monday replaces the first.
  app.post('/api/target-hours', (request, reply) => {
    const input = parse(targetFields.extend({ id: z.uuid().optional() }), request.body);
    const now = nowIso();
    const value: TargetHours = {
      ...input,
      id: input.id ?? randomUUID(),
      updatedAt: now,
      deletedAt: null,
    };
    db.transaction((tx) => {
      if (getTargetHours(tx, value.id))
        throw new HttpError(409, 'exists', 'Eintrag existiert bereits');
      for (const other of listTargetHours(tx)) {
        if (other.validFrom === value.validFrom) {
          saveTargetHours(tx, { ...other, deletedAt: now, updatedAt: now });
        }
      }
      saveTargetHours(tx, value);
    });
    return reply.status(201).send(value);
  });

  app.put('/api/target-hours/:id', (request) => {
    const { id } = parse(idParams, request.params);
    const input = parse(targetFields, request.body);
    const now = nowIso();
    return db.transaction((tx) => {
      const existing = getTargetHours(tx, id);
      if (!existing || existing.deletedAt !== null) throw notFound();
      const value: TargetHours = { ...existing, ...input, updatedAt: now };
      saveTargetHours(tx, value);
      return value;
    });
  });

  app.delete('/api/target-hours/:id', (request, reply) => {
    const { id } = parse(idParams, request.params);
    const now = nowIso();
    db.transaction((tx) => {
      const existing = getTargetHours(tx, id);
      if (!existing || existing.deletedAt !== null) throw notFound();
      saveTargetHours(tx, { ...existing, deletedAt: now, updatedAt: now });
    });
    return reply.status(204).send();
  });

  // --- Settings ---

  app.get('/api/settings', () => getSettings(db));

  app.put('/api/settings', (request) => {
    const input = parse(settingsFields, request.body);
    const value = { ...input, updatedAt: nowIso() };
    db.transaction((tx) => saveSettings(tx, value));
    return value;
  });
}
