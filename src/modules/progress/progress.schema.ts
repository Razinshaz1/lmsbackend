import { z } from 'zod';

export const upsertProgressSchema = z.object({
  last_position_seconds: z.coerce.number().finite().min(0).default(0),
  is_completed: z.boolean().optional().default(false),
});

export type UpsertProgressInput = z.infer<typeof upsertProgressSchema>;
