import { z } from 'zod'

export const stampStripSearchParamsSchema = z.object({
  perReward: z.coerce.number().int().min(1).max(12),
  size: z.enum(['google', 'walletwallet']).default('google'),
  stamps: z.coerce.number().int().min(0).max(100),
})

export type StampStripSearchParams = z.infer<
  typeof stampStripSearchParamsSchema
>
