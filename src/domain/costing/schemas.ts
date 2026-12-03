import {
  MAX_PRODUCT_AMOUNT_PESOS,
  pesosToCents,
} from '@/domain/catalog/product'
import { z } from 'zod'

import { baseUnitForPurchaseUnit } from './costing'
import { BASE_UNITS, PURCHASE_UNITS, SUPPLY_KINDS } from './types'

export const baseUnitSchema = z.enum(BASE_UNITS)
export const purchaseUnitSchema = z.enum(PURCHASE_UNITS)
export const supplyKindSchema = z.enum(SUPPLY_KINDS)

const checkboxSchema = z.preprocess((value) => value === 'on', z.boolean())

const notesSchema = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .transform((value) => (value ? value : null))

const quantityInputSchema = z
  .string()
  .trim()
  .regex(
    /^\d+(?:\.\d{1,3})?$/,
    'Usa una cantidad mayor a 0 con hasta tres decimales.'
  )
  .transform(Number)
  .refine((value) => value > 0, 'La cantidad debe ser mayor a 0.')
  .refine((value) => value <= 999_999_999, 'La cantidad es demasiado grande.')

const priceInputSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d{1,2})?$/, 'Usa un precio válido con hasta dos decimales.')
  .transform(pesosToCents)
  .refine(
    (cents) => cents <= MAX_PRODUCT_AMOUNT_PESOS * 100,
    'El monto no puede superar $1,000,000.'
  )

/**
 * Builds a percentage input constrained to a maximum whole percentage.
 *
 * @param maximum - Highest allowed percentage.
 */
function percentageInputSchema(maximum: number): z.ZodType<number, string> {
  return z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, 'Usa un porcentaje con hasta dos decimales.')
    .transform(Number)
    .refine(
      (value) => value <= maximum,
      `El porcentaje no puede superar ${maximum}.`
    )
}

export const supplyFormSchema = z
  .object({
    active: checkboxSchema,
    baseUnit: baseUnitSchema,
    kind: supplyKindSchema,
    name: z.string().trim().min(1).max(120),
    notes: notesSchema,
    purchasePrice: priceInputSchema,
    purchaseQuantity: quantityInputSchema,
    purchaseUnit: purchaseUnitSchema,
  })
  .superRefine((value, context) => {
    if (baseUnitForPurchaseUnit(value.purchaseUnit) !== value.baseUnit) {
      context.addIssue({
        code: 'custom',
        message: 'La unidad de compra no corresponde a la unidad base.',
        path: ['purchaseUnit'],
      })
    }
  })
  .transform(({ purchasePrice, ...supply }) => ({
    ...supply,
    purchasePriceCents: purchasePrice,
  }))

const preparationItemSchema = z.object({
  quantity: quantityInputSchema,
  supplyId: z.uuid(),
})

export const preparationFormSchema = z
  .object({
    active: checkboxSchema,
    items: z
      .array(preparationItemSchema)
      .min(1, 'Agrega al menos un insumo a la preparación.'),
    name: z.string().trim().min(1).max(120),
    notes: notesSchema,
    wastePercent: percentageInputSchema(90),
    yieldLabel: z.string().trim().min(1).max(60),
    yieldQuantity: quantityInputSchema,
    yieldUnit: baseUnitSchema,
  })
  .superRefine((value, context) => {
    const seenSupplyIds = new Set<string>()
    value.items.forEach((item, index) => {
      if (seenSupplyIds.has(item.supplyId)) {
        context.addIssue({
          code: 'custom',
          message: 'Cada insumo puede aparecer una sola vez.',
          path: ['items', index, 'supplyId'],
        })
      }
      seenSupplyIds.add(item.supplyId)
    })
  })

const recipeItemSchema = z.object({
  kind: z.enum(['preparation', 'supply']),
  quantity: quantityInputSchema,
  referenceId: z.uuid(),
})

export const productRecipeFormSchema = z
  .object({
    items: z.array(recipeItemSchema),
  })
  .superRefine((value, context) => {
    const seenItems = new Set<string>()
    value.items.forEach((item, index) => {
      const key = `${item.kind}:${item.referenceId}`
      if (seenItems.has(key)) {
        context.addIssue({
          code: 'custom',
          message: 'Cada insumo o preparación puede aparecer una sola vez.',
          path: ['items', index, 'referenceId'],
        })
      }
      seenItems.add(key)
    })
  })
