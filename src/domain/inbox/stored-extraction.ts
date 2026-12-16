import { z } from 'zod'

import type { OrderExtraction } from './types'

/**
 * Reads a stored extraction back, rejecting rows from older shapes. Fields
 * added later (`depositMethod`, `shippingPesos`) default to null.
 */
export const storedExtractionSchema: z.ZodType<OrderExtraction> = z.object({
  address: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  contactName: z.string().nullable(),
  deliveryDate: z.string().nullable(),
  deliveryTime: z.string().nullable(),
  depositMethod: z
    .enum(['cash', 'transfer', 'card'])
    .nullish()
    .transform((value) => value ?? null),
  depositPesos: z.number().nullable(),
  fulfillment: z.enum(['pickup', 'delivery']).nullable(),
  isOrder: z.boolean(),
  items: z.array(
    z.object({
      attributes: z
        .object({
          filling: z.string().optional(),
          flavor: z.string().optional(),
          notes: z.string().optional(),
          servings: z.number().optional(),
          theme: z.string().optional(),
        })
        .nullable(),
      name: z.string(),
      productId: z.string().nullable(),
      quantity: z.number(),
      unitPricePesos: z.number().nullable(),
    })
  ),
  notes: z.string().nullable(),
  shippingPesos: z
    .number()
    .nullish()
    .transform((value) => value ?? null),
  summary: z.string(),
})
