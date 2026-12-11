import { z } from 'zod';
import { isTime } from '../time/berlin';
import { isIsoDate } from '../time/calendar';

/** A UTC instant (ISO 8601 with "Z"), precise to the minute. */
export const instantSchema = z.iso
  .datetime()
  .refine((value) => Date.parse(value) % 60_000 === 0, 'Zeitpunkt muss minutengenau sein');

/** A calendar date YYYY-MM-DD. */
export const isoDateSchema = z.string().refine(isIsoDate, 'Ungültiges Datum');

/** A wall-clock time HH:mm. */
export const timeSchema = z.string().refine(isTime, 'Ungültige Uhrzeit');

/** Fields every synchronised record carries (ADR-0007). */
export const syncFields = {
  id: z.uuid(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
};
