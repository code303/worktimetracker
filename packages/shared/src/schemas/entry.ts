import { z } from 'zod';
import { instantSchema, syncFields } from './common';

export const CATEGORIES = ['organisation', 'arbeit', 'meeting', 'pause'] as const;
export const categorySchema = z.enum(CATEGORIES);
export type Category = z.infer<typeof categorySchema>;

/** German labels for UI and CSV. */
export const CATEGORY_LABELS: Record<Category, string> = {
  organisation: 'Organisation',
  arbeit: 'Arbeit',
  meeting: 'Meeting',
  pause: 'Pause',
};

/** A time entry; `end` is null while it is running. */
export const entrySchema = z
  .object({
    ...syncFields,
    start: instantSchema,
    end: instantSchema.nullable(),
    category: categorySchema,
    title: z.string().trim().max(200),
    jiraId: z.string().trim().min(1).max(50).nullable(),
  })
  .refine((e) => e.end === null || Date.parse(e.end) > Date.parse(e.start), {
    message: 'Ende muss nach dem Beginn liegen',
    path: ['end'],
  });
export type Entry = z.infer<typeof entrySchema>;
