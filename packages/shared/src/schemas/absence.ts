import { z } from 'zod';
import { isoDateSchema, syncFields } from './common';

export const absenceTypeSchema = z.enum(['urlaub', 'krank']);
export type AbsenceType = z.infer<typeof absenceTypeSchema>;

export const ABSENCE_LABELS: Record<AbsenceType, string> = {
  urlaub: 'Urlaub',
  krank: 'Krank',
};

/** A day marked as vacation or sick leave, whole or half. */
export const absenceSchema = z.object({
  ...syncFields,
  date: isoDateSchema,
  type: absenceTypeSchema,
  halfDay: z.boolean(),
});
export type Absence = z.infer<typeof absenceSchema>;
