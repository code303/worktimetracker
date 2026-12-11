import { isoDateSchema } from '@wtt/shared';
import { z } from 'zod';

/** Query parameters ?from=YYYY-MM-DD&to=YYYY-MM-DD with from ≤ to. */
export const rangeQuery = z
  .object({ from: isoDateSchema, to: isoDateSchema })
  .refine((q) => q.from <= q.to, { message: '„von“ muss vor „bis“ liegen', path: ['to'] });

export const idParams = z.object({ id: z.uuid() });

export const resolveQuery = z.object({
  resolve: z.enum(['true', 'false']).optional(),
});
