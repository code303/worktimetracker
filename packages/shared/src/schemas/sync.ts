import { z } from 'zod';
import { absenceSchema } from './absence';
import { entrySchema } from './entry';
import { settingsSchema } from './settings';
import { targetHoursSchema } from './targetHours';

/** Changes sent by the app (ADR-0018). */
export const syncChangesSchema = z.object({
  entries: z.array(entrySchema),
  absences: z.array(absenceSchema),
  targetHours: z.array(targetHoursSchema),
  settings: settingsSchema.nullable(),
});
export type SyncChanges = z.infer<typeof syncChangesSchema>;

export const syncRequestSchema = z.object({
  /** Highest server revision the app has received; 0 on the first sync. */
  since: z.number().int().min(0),
  changes: syncChangesSchema,
});
export type SyncRequest = z.infer<typeof syncRequestSchema>;

const serverRev = { serverRev: z.number().int().positive() };

export const syncResponseSchema = z.object({
  /** New cursor: the highest server revision contained in this response. */
  cursor: z.number().int().min(0),
  /** Server clock, so the app can detect a wrong device clock (ADR-0007). */
  serverTime: z.iso.datetime(),
  changes: z.object({
    entries: z.array(entrySchema.and(z.object(serverRev))),
    absences: z.array(absenceSchema.extend(serverRev)),
    targetHours: z.array(targetHoursSchema.extend(serverRev)),
    settings: settingsSchema.extend(serverRev).nullable(),
  }),
  /** Entries the server stopped, trimmed or split while resolving overlaps (ADR-0015). */
  adjustedEntryIds: z.array(z.uuid()),
});
export type SyncResponse = z.infer<typeof syncResponseSchema>;
