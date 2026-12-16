import { isIsoDate } from '@/domain/orders/iso-date'
import { ORDER_FULFILLMENTS, PAYMENT_METHODS } from '@/domain/orders/types'
import { z } from 'zod'

import { InboxError } from './errors'
import type { CatalogEntry, ExtractedItem, OrderExtraction } from './types'

const MAX_PESOS = 1_000_000
const MAX_QUANTITY = 10_000

/**
 * Builds a lenient optional text field: wrong types and blanks become null.
 *
 * @param max - Maximum length kept after trimming.
 */
function lenientText(max: number): z.ZodType<string | null> {
  return z
    .string()
    .trim()
    .nullish()
    .catch(null)
    .transform((value) => (value ? value.slice(0, max) : null))
}

/**
 * Builds a lenient optional amount in pesos: anything invalid becomes null.
 */
function lenientPesos(): z.ZodType<number | null> {
  return z
    .number()
    .min(0)
    .max(MAX_PESOS)
    .nullish()
    .catch(null)
    .transform((value) => value ?? null)
}

const attributesSchema = z
  .object({
    filling: lenientText(500),
    flavor: lenientText(500),
    notes: lenientText(500),
    servings: z
      .number()
      .int()
      .min(1)
      .max(10_000)
      .nullish()
      .catch(null)
      .transform((value) => value ?? null),
    theme: lenientText(500),
  })
  .nullish()
  .catch(null)
  .transform((value): ExtractedItem['attributes'] => {
    if (!value) return null
    const cleaned = Object.fromEntries(
      Object.entries(value).filter(([, entry]) => entry !== null)
    ) as NonNullable<ExtractedItem['attributes']>
    return Object.keys(cleaned).length > 0 ? cleaned : null
  })

const itemSchema = z.object({
  attributes: attributesSchema,
  name: z.string().trim().min(1).max(160),
  productId: lenientText(80),
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  unitPricePesos: lenientPesos(),
})

const extractionSchema = z.object({
  address: lenientText(500),
  confidence: z.number().min(0).max(1),
  contactName: lenientText(160),
  deliveryDate: z
    .string()
    .trim()
    .nullish()
    .catch(null)
    .transform((value) => (value && isIsoDate(value) ? value : null)),
  deliveryTime: z
    .string()
    .trim()
    .nullish()
    .catch(null)
    .transform((value) =>
      value && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : null
    ),
  depositMethod: z
    .enum(PAYMENT_METHODS)
    .nullish()
    .catch(null)
    .transform((value) => value ?? null),
  depositPesos: lenientPesos(),
  fulfillment: z
    .enum(ORDER_FULFILLMENTS)
    .nullish()
    .catch(null)
    .transform((value) => value ?? null),
  isOrder: z.boolean(),
  items: z
    .array(z.unknown())
    .nullish()
    .transform((value) => value ?? []),
  notes: lenientText(1000),
  shippingPesos: lenientPesos(),
  summary: z.string().trim().max(1000).catch(''),
})

/**
 * Removes `<think>…</think>` blocks that reasoning models prepend.
 *
 * @param content - Raw model message.
 */
export function stripThinking(content: string): string {
  return content.replaceAll(/<think>[\s\S]*?<\/think>/gi, '').trim()
}

/**
 * Extracts the JSON object from a model message, tolerating code fences.
 *
 * @param content - Raw model message.
 */
function parseJsonObject(content: string): unknown {
  const stripped = stripThinking(content)
  const unfenced = stripped
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  try {
    return JSON.parse(unfenced)
  } catch {
    throw new InboxError('EXTRACTION_INVALID', 'Model output is not valid JSON')
  }
}

/**
 * Parses and validates the model output.
 *
 * Unknown `productId` values become custom lines (kept by name), invalid
 * optional fields become null, and invalid lines are dropped. Only a broken
 * JSON document or a missing `isOrder`/`confidence` is rejected.
 *
 * @param content - Raw model message (may include thinking or code fences).
 * @param catalog - Catalog the model was shown; defines valid product ids.
 */
export function parseExtraction(
  content: string,
  catalog: readonly CatalogEntry[]
): OrderExtraction {
  const parsed = extractionSchema.safeParse(parseJsonObject(content))
  if (!parsed.success) {
    throw new InboxError(
      'EXTRACTION_INVALID',
      'Model output does not match the expected shape'
    )
  }

  const knownIds = new Set(catalog.map((entry) => entry.id))
  const items = parsed.data.items.flatMap((raw): ExtractedItem[] => {
    const item = itemSchema.safeParse(raw)
    if (!item.success) return []
    const productId =
      item.data.productId && knownIds.has(item.data.productId)
        ? item.data.productId
        : null
    return [{ ...item.data, productId }]
  })

  return { ...parsed.data, items }
}
