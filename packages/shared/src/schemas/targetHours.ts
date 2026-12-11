import { z } from 'zod';
import { isMonday } from '../time/calendar';
import { isoDateSchema, syncFields } from './common';

/** Default weekly target: 40 hours. */
export const DEFAULT_WEEKLY_TARGET_MINUTES = 2400;

/**
 * Weekly target valid from a Monday on (ADR-0019). The value is a multiple of 10 minutes
 * so that the daily target (1/5) and half of it are whole minutes (ADR-0021).
 */
export const targetHoursSchema = z.object({
  ...syncFields,
  validFrom: isoDateSchema.refine(isMonday, '„Gültig ab“ muss ein Montag sein'),
  weeklyTargetMinutes: z
    .number()
    .int()
    .min(0)
    .max(7 * 24 * 60)
    .refine((m) => m % 10 === 0, 'Wochen-Soll muss ein Vielfaches von 10 Minuten sein'),
});
export type TargetHours = z.infer<typeof targetHoursSchema>;
