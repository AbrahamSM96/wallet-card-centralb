import type { ProductCostSummary } from '@/domain/costing/types'
import { z } from 'zod'

import { type Product, PRODUCT_CATEGORIES } from './product'

export const PRODUCT_CATEGORY_FILTERS = ['all', ...PRODUCT_CATEGORIES] as const

export const PRODUCT_STATE_FILTERS = ['active', 'inactive', 'all'] as const

export const PRODUCT_COST_FILTERS = [
  'all',
  'recipe',
  'manual',
  'missing',
  'incomplete',
] as const

export const PRODUCT_SORT_ORDERS = [
  'menu',
  'name',
  'price-asc',
  'price-desc',
  'margin-asc',
  'margin-desc',
] as const

export type ProductCategoryFilter = (typeof PRODUCT_CATEGORY_FILTERS)[number]
export type ProductStateFilter = (typeof PRODUCT_STATE_FILTERS)[number]
export type ProductCostFilter = (typeof PRODUCT_COST_FILTERS)[number]
export type ProductSortOrder = (typeof PRODUCT_SORT_ORDERS)[number]

export type ProductFilters = {
  category: ProductCategoryFilter
  cost: ProductCostFilter
  featured: boolean
  lowMargin: boolean
  order: ProductSortOrder
  q: string
  state: ProductStateFilter
}

export type ProductFilterEntry = {
  cost: Pick<
    ProductCostSummary,
    'costCents' | 'costSource' | 'incomplete' | 'lowMargin' | 'margin'
  >
  product: Product
}

export type ProductCategoryCounts = Record<ProductCategoryFilter, number>

export type ProductQuickCounts = {
  incomplete: number
  lowMargin: number
  missing: number
}

export const DEFAULT_PRODUCT_FILTERS: ProductFilters = {
  category: 'all',
  cost: 'all',
  featured: false,
  lowMargin: false,
  order: 'menu',
  q: '',
  state: 'active',
}

const booleanSearchParamSchema = z.preprocess(
  (value) => value === '1',
  z.boolean()
)

const productFiltersSearchSchema = z
  .object({
    categoria: z.enum(PRODUCT_CATEGORY_FILTERS).catch('all'),
    costo: z.enum(PRODUCT_COST_FILTERS).catch('all'),
    destacados: booleanSearchParamSchema,
    estado: z.enum(PRODUCT_STATE_FILTERS).catch('active'),
    margen: booleanSearchParamSchema,
    orden: z.enum(PRODUCT_SORT_ORDERS).catch('menu'),
    q: z.string().trim().max(120).catch(''),
  })
  .transform((value): ProductFilters => ({
    category: value.categoria,
    cost: value.costo,
    featured: value.destacados,
    lowMargin: value.margen,
    order: value.orden,
    q: value.q,
    state: value.estado,
  }))

type SearchParamsInput = Record<string, string | string[] | undefined>

/**
 * Reads a single search-param value, keeping the first one when repeated.
 *
 * @param value - Raw Next.js search-param value.
 */
function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

/**
 * Validates URL search parameters, falling back per field when invalid.
 *
 * @param input - Untrusted Next.js search parameters.
 */
export function parseProductFilters(input: SearchParamsInput): ProductFilters {
  const parsed = productFiltersSearchSchema.safeParse({
    categoria: firstValue(input.categoria),
    costo: firstValue(input.costo),
    destacados: firstValue(input.destacados),
    estado: firstValue(input.estado),
    margen: firstValue(input.margen),
    orden: firstValue(input.orden),
    q: firstValue(input.q),
  })

  return parsed.success ? parsed.data : DEFAULT_PRODUCT_FILTERS
}

/**
 * Validates filters read from the browser's current URL.
 *
 * @param params - Current URL search parameters.
 */
export function productFiltersFromSearchParams(
  params: URLSearchParams
): ProductFilters {
  return parseProductFilters({
    categoria: params.get('categoria') ?? undefined,
    costo: params.get('costo') ?? undefined,
    destacados: params.get('destacados') ?? undefined,
    estado: params.get('estado') ?? undefined,
    margen: params.get('margen') ?? undefined,
    orden: params.get('orden') ?? undefined,
    q: params.get('q') ?? undefined,
  })
}

/**
 * Serializes filters to the URL, omitting defaults to keep links short.
 *
 * @param filters - Current catalog filters.
 */
export function productFiltersToSearchParams(
  filters: ProductFilters
): URLSearchParams {
  const params = new URLSearchParams()

  const query = filters.q.trim()
  if (query) params.set('q', query)
  if (filters.category !== 'all') params.set('categoria', filters.category)
  if (filters.state !== 'active') params.set('estado', filters.state)
  if (filters.cost !== 'all') params.set('costo', filters.cost)
  if (filters.lowMargin) params.set('margen', '1')
  if (filters.featured) params.set('destacados', '1')
  if (filters.order !== 'menu') params.set('orden', filters.order)

  return params
}

/**
 * Compares two filter sets by value. Surrounding spaces in the search text are
 * ignored so a trailing space typed by the user is not undone by the URL sync.
 *
 * @param left - First filter set.
 * @param right - Second filter set.
 */
export function areProductFiltersEqual(
  left: ProductFilters,
  right: ProductFilters
): boolean {
  return (
    left.category === right.category &&
    left.cost === right.cost &&
    left.featured === right.featured &&
    left.lowMargin === right.lowMargin &&
    left.order === right.order &&
    left.q.trim() === right.q.trim() &&
    left.state === right.state
  )
}

/**
 * Reports whether the filters differ from the default catalog view.
 *
 * @param filters - Current catalog filters.
 */
export function hasActiveProductFilters(filters: ProductFilters): boolean {
  return !areProductFiltersEqual(filters, DEFAULT_PRODUCT_FILTERS)
}

/**
 * Removes accents and capitalization so searches match natural input.
 *
 * @param value - Text to normalize.
 */
export function normalizeProductSearch(value: string): string {
  return value
    .normalize('NFD')
    .replaceAll(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/**
 * Searches a product by name, id, and description, ignoring accents.
 *
 * @param product - Product being tested.
 * @param query - Raw search text.
 */
export function matchesProductSearch(
  product: Pick<Product, 'description' | 'id' | 'name'>,
  query: string
): boolean {
  const tokens = normalizeProductSearch(query).trim().split(/\s+/)
  if (tokens.length === 1 && tokens[0] === '') return true

  const haystack = normalizeProductSearch(
    `${product.name} ${product.id} ${product.description}`
  )
  return tokens.every((token) => haystack.includes(token))
}

/**
 * Tests one catalog entry against every active filter.
 *
 * @param entry - Product with its cost summary.
 * @param filters - Active catalog filters.
 */
function matchesFilters(
  entry: ProductFilterEntry,
  filters: ProductFilters
): boolean {
  const { cost, product } = entry

  if (!matchesProductSearch(product, filters.q)) return false
  if (filters.category !== 'all' && product.category !== filters.category) {
    return false
  }
  if (filters.state === 'active' && !product.active) return false
  if (filters.state === 'inactive' && product.active) return false
  if (filters.featured && !product.featured) return false
  if (filters.lowMargin && !cost.lowMargin) return false

  switch (filters.cost) {
    case 'recipe':
      return cost.costSource === 'recipe'
    case 'manual':
      return cost.costSource === 'manual'
    case 'missing':
      return cost.costSource === 'missing'
    case 'incomplete':
      return cost.incomplete
    default:
      return true
  }
}

/**
 * Compares products by name using Spanish collation.
 *
 * @param left - First catalog entry.
 * @param right - Second catalog entry.
 */
function compareNames(
  left: ProductFilterEntry,
  right: ProductFilterEntry
): number {
  return left.product.name.localeCompare(right.product.name, 'es', {
    sensitivity: 'base',
  })
}

/**
 * Compares products by their menu order, then name.
 *
 * @param left - First catalog entry.
 * @param right - Second catalog entry.
 */
function compareMenuOrder(
  left: ProductFilterEntry,
  right: ProductFilterEntry
): number {
  return (
    left.product.sortOrder - right.product.sortOrder ||
    compareNames(left, right)
  )
}

/**
 * Compares nullable numbers, always placing null values last.
 *
 * @param left - First value.
 * @param right - Second value.
 * @param direction - 1 for ascending, -1 for descending.
 */
function compareNullable(
  left: number | null,
  right: number | null,
  direction: 1 | -1
): number {
  if (left === null && right === null) return 0
  if (left === null) return 1
  if (right === null) return -1
  return direction * (left - right)
}

/**
 * Sorts catalog entries using the selected order.
 *
 * @param entries - Filtered catalog entries.
 * @param order - Selected sort order.
 */
function sortEntries(
  entries: ProductFilterEntry[],
  order: ProductSortOrder
): ProductFilterEntry[] {
  return entries.toSorted((left, right) => {
    switch (order) {
      case 'name':
        return compareNames(left, right) || compareMenuOrder(left, right)
      case 'price-asc':
        return (
          left.product.priceCents - right.product.priceCents ||
          compareMenuOrder(left, right)
        )
      case 'price-desc':
        return (
          right.product.priceCents - left.product.priceCents ||
          compareMenuOrder(left, right)
        )
      case 'margin-asc':
        return (
          compareNullable(left.cost.margin, right.cost.margin, 1) ||
          compareMenuOrder(left, right)
        )
      case 'margin-desc':
        return (
          compareNullable(left.cost.margin, right.cost.margin, -1) ||
          compareMenuOrder(left, right)
        )
      default:
        return compareMenuOrder(left, right)
    }
  })
}

/**
 * Filters and sorts catalog entries in one pass for the client toolbar.
 *
 * @param entries - Every product with its calculated cost.
 * @param filters - Active search, facets, and sort order.
 */
export function filterProductEntries(
  entries: ProductFilterEntry[],
  filters: ProductFilters
): ProductFilterEntry[] {
  return sortEntries(
    entries.filter((entry) => matchesFilters(entry, filters)),
    filters.order
  )
}

/**
 * Counts each category after every filter except category itself.
 *
 * @param entries - Every product with its calculated cost.
 * @param filters - Active search, facets, and sort order.
 */
export function getProductCategoryCounts(
  entries: ProductFilterEntry[],
  filters: ProductFilters
): ProductCategoryCounts {
  const counts: ProductCategoryCounts = {
    all: 0,
    brownies: 0,
    cheesecakes: 0,
    cupcakes: 0,
    galletas: 0,
    pasteles: 0,
  }
  const withoutCategory: ProductFilters = { ...filters, category: 'all' }

  for (const entry of entries) {
    if (!matchesFilters(entry, withoutCategory)) continue
    counts.all += 1
    counts[entry.product.category] += 1
  }

  return counts
}

/**
 * Counts shortcut filters within the current search, category, and state.
 *
 * @param entries - Every product with its calculated cost.
 * @param filters - Active search, facets, and sort order.
 */
export function getProductQuickCounts(
  entries: ProductFilterEntry[],
  filters: ProductFilters
): ProductQuickCounts {
  const base: ProductFilters = {
    ...filters,
    cost: 'all',
    lowMargin: false,
  }

  return {
    incomplete: entries.filter((entry) =>
      matchesFilters(entry, { ...base, cost: 'incomplete' })
    ).length,
    lowMargin: entries.filter((entry) =>
      matchesFilters(entry, { ...base, lowMargin: true })
    ).length,
    missing: entries.filter((entry) =>
      matchesFilters(entry, { ...base, cost: 'missing' })
    ).length,
  }
}
