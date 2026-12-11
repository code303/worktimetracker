import { z } from 'zod';
import { isoDateSchema, timeSchema } from './common';

/** The single settings record; synchronised as a whole (ADR-0018). */
export const settingsSchema = z.object({
  /** First day counted in the time account. */
  balanceStartDate: isoDateSchema,
  /** Carried-over balance in minutes, may be negative. */
  balanceStartMinutes: z.number().int(),
  /** Reminder after a running entry has lasted this long (UC-19). */
  reminderAfterMinutes: z.number().int().positive(),
  /** Reminder when a running entry passes this time of day (UC-19). */
  reminderAtTime: timeSchema,
  updatedAt: z.iso.datetime(),
});
export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_REMINDER_AFTER_MINUTES = 600;
export const DEFAULT_REMINDER_AT_TIME = '19:00';
