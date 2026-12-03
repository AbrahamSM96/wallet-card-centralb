import { z } from 'zod'

export const PRODUCT_CATEGORIES = [
  'brownies',
  'cheesecakes',
  'cupcakes',
  'pasteles',
  'galletas',
] as const

export const PRODUCTS_CACHE_TAG = 'products'

export const MAX_PRODUCT_AMOUNT_PESOS = 1_000_000

const MAX_PRODUCT_AMOUNT_CENTS = MAX_PRODUCT_AMOUNT_PESOS * 100
const MAX_PRODUCT_AMOUNT_MESSAGE = `El monto no puede superar $${MAX_PRODUCT_AMOUNT_PESOS.toLocaleString('en-US')}.`

export const productCategorySchema = z.enum(PRODUCT_CATEGORIES)

export const productIdSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)

export type ProductCategory = z.infer<typeof productCategorySchema>

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  brownies: 'Brownies',
  cheesecakes: 'Cheesecakes',
  cupcakes: 'Cupcakes',
  galletas: 'Galletas',
  pasteles: 'Pasteles',
}

export type Product = {
  active: boolean
  category: ProductCategory
  costCents: number | null
  createdAt: Date
  description: string
  emoji: string | null
  featured: boolean
  fromColor: string | null
  id: string
  name: string
  priceCents: number
  sortOrder: number
  toColor: string | null
  updatedAt: Date
}

export type PublicProduct = {
  category: ProductCategory
  description: string
  emoji: string | null
  featured: boolean
  from_color: string | null
  id: string
  name: string
  price: number
  to_color: string | null
}

export type PublicProductsPayload = {
  products: PublicProduct[]
  updatedAt: string
}

export type ImportedProduct = Omit<
  Product,
  'costCents' | 'createdAt' | 'updatedAt'
>

export type ProductImportRow = Omit<ImportedProduct, 'sortOrder'>

export type ProductWriteInput = ImportedProduct & {
  costCents: number | null
}

export type ProductFormState = {
  error?: string
}

const colorInputSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === '' || /^#[0-9a-f]{6}$/i.test(value),
    'Usa un color hexadecimal de seis dígitos.'
  )
  .transform((value) => (value === '' ? null : value.toLowerCase()))

const optionalTextSchema = z
  .string()
  .trim()
  .max(32)
  .optional()
  .transform((value) => (value ? value : null))

const pesosInputSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d{1,2})?$/, 'Usa un precio válido con hasta dos decimales.')
  .transform(pesosToCents)
  .refine(
    (cents) => cents <= MAX_PRODUCT_AMOUNT_CENTS,
    MAX_PRODUCT_AMOUNT_MESSAGE
  )

const optionalPesosInputSchema = z
  .union([z.literal(''), pesosInputSchema])
  .transform((value) => (value === '' ? null : value))

export const productImportRowSchema = z
  .object({
    active: z.enum(['TRUE', 'FALSE']).transform((value) => value === 'TRUE'),
    category: productCategorySchema,
    description: z.string().trim().default(''),
    emoji: optionalTextSchema,
    featured: z.enum(['TRUE', '']).transform((value) => value === 'TRUE'),
    from_color: colorInputSchema,
    id: productIdSchema,
    name: z.string().trim().min(1).max(160),
    price: pesosInputSchema,
    to_color: colorInputSchema,
  })
  .transform(
    ({ from_color, price, to_color, ...product }): ProductImportRow => ({
      ...product,
      fromColor: from_color,
      priceCents: price,
      toColor: to_color,
    })
  )

export const productFormSchema = z
  .object({
    active: z.preprocess((value) => value === 'on', z.boolean()),
    category: productCategorySchema,
    cost: optionalPesosInputSchema,
    description: z.string().trim().max(1000).default(''),
    emoji: optionalTextSchema,
    featured: z.preprocess((value) => value === 'on', z.boolean()),
    fromColor: colorInputSchema,
    id: productIdSchema,
    name: z.string().trim().min(1).max(160),
    price: pesosInputSchema,
    sortOrder: z.coerce.number().int().min(0).max(100_000),
    toColor: colorInputSchema,
  })
  .transform(({ cost, price, ...product }): ProductWriteInput => ({
    ...product,
    costCents: cost,
    priceCents: price,
  }))

export type CatalogImportPlan = {
  created: ImportedProduct[]
  missingFromCsv: Product[]
  unchanged: ImportedProduct[]
  updated: ImportedProduct[]
}

export type ProductFieldChange = {
  field: string
  from: string
  to: string
}

/**
 * Builds the public representation without costs or internal timestamps.
 *
 * @param product - Persisted catalog product.
 */
export function toPublicProduct(product: Product): PublicProduct {
  return {
    category: product.category,
    description: product.description,
    emoji: product.emoji,
    featured: product.featured,
    from_color: product.fromColor,
    id: product.id,
    name: product.name,
    price: product.priceCents / 100,
    to_color: product.toColor,
  }
}

/**
 * Builds the public catalog payload in menu order.
 *
 * @param products - Every persisted product, active or inactive.
 */
export function toPublicProductsPayload(
  products: Product[]
): PublicProductsPayload {
  const activeProducts = products
    .filter((product) => product.active)
    .toSorted((left, right) => left.sortOrder - right.sortOrder)
  const updatedAt = products.reduce(
    (latest, product) => Math.max(latest, product.updatedAt.getTime()),
    0
  )

  return {
    products: activeProducts.map(toPublicProduct),
    updatedAt: new Date(updatedAt).toISOString(),
  }
}

/**
 * Calculates gross margin as a rounded percentage.
 *
 * @param priceCents - Selling price in cents.
 * @param costCents - Cost in cents, or null when it was not captured.
 */
export function marginPercent(
  priceCents: number,
  costCents: number | null
): number | null {
  if (costCents === null || priceCents <= 0) return null
  return Math.round(((priceCents - costCents) / priceCents) * 1000) / 10
}

/**
 * Converts a product name into a stable, URL-safe id suggestion.
 *
 * @param name - Human-readable product name.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-+|-+$/g, '')
}

/**
 * Compares persisted and imported products while intentionally ignoring cost.
 *
 * @param existing - Product currently stored in the database.
 * @param incoming - Validated product from the CSV.
 */
export function isSameImportedProduct(
  existing: Product,
  incoming: ImportedProduct
): boolean {
  return (
    existing.active === incoming.active &&
    existing.category === incoming.category &&
    existing.description === incoming.description &&
    existing.emoji === incoming.emoji &&
    existing.featured === incoming.featured &&
    existing.fromColor === incoming.fromColor &&
    existing.id === incoming.id &&
    existing.name === incoming.name &&
    existing.priceCents === incoming.priceCents &&
    existing.sortOrder === incoming.sortOrder &&
    existing.toColor === incoming.toColor
  )
}

const IMPORTED_PRODUCT_FIELDS = [
  'active',
  'category',
  'description',
  'emoji',
  'featured',
  'fromColor',
  'name',
  'priceCents',
  'sortOrder',
  'toColor',
] as const

/**
 * Lists each imported field that differs from the persisted product.
 *
 * Costs are intentionally excluded because imports never touch them.
 *
 * @param existing - Product currently stored in the database.
 * @param incoming - Validated product from the CSV.
 */
export function diffImportedProduct(
  existing: Product,
  incoming: ImportedProduct
): ProductFieldChange[] {
  const changes: ProductFieldChange[] = []

  for (const field of IMPORTED_PRODUCT_FIELDS) {
    const before = existing[field]
    const after = incoming[field]
    if (before === after) continue

    changes.push({
      field: field === 'priceCents' ? 'price' : field,
      from: formatChangeValue(field, before),
      to: formatChangeValue(field, after),
    })
  }

  return changes
}

/**
 * Formats a field value for the import diff output.
 *
 * @param field - Imported product field being compared.
 * @param value - Persisted or incoming value.
 */
function formatChangeValue(
  field: (typeof IMPORTED_PRODUCT_FIELDS)[number],
  value: boolean | number | string | null
): string {
  if (value === null || value === '') return '(vacío)'
  if (field === 'priceCents') return String(Number(value) / 100)
  return String(value)
}

/**
 * Classifies CSV rows against the current catalog without writing anything.
 *
 * @param existingProducts - Products currently stored in the database.
 * @param incomingProducts - Validated products parsed from the CSV.
 */
export function buildCatalogImportPlan(
  existingProducts: Product[],
  incomingProducts: ImportedProduct[]
): CatalogImportPlan {
  const existingById = new Map(
    existingProducts.map((product) => [product.id, product])
  )
  const incomingIds = new Set(incomingProducts.map((product) => product.id))
  const plan: CatalogImportPlan = {
    created: [],
    missingFromCsv: existingProducts.filter(
      (product) => !incomingIds.has(product.id)
    ),
    unchanged: [],
    updated: [],
  }

  for (const incoming of incomingProducts) {
    const existing = existingById.get(incoming.id)
    if (!existing) {
      plan.created.push(incoming)
    } else if (isSameImportedProduct(existing, incoming)) {
      plan.unchanged.push(incoming)
    } else {
      plan.updated.push(incoming)
    }
  }

  return plan
}

/**
 * Converts a decimal pesos string into integer cents without floating point.
 *
 * @param value - Validated decimal string with at most two fractional digits.
 */
export function pesosToCents(value: string): number {
  const [whole = '0', fraction = ''] = value.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}
