import { describe, expect, it } from 'vitest'

import type { Product } from './product'
import {
  areProductFiltersEqual,
  DEFAULT_PRODUCT_FILTERS,
  filterProductEntries,
  getProductCategoryCounts,
  getProductQuickCounts,
  hasActiveProductFilters,
  matchesProductSearch,
  normalizeProductSearch,
  parseProductFilters,
  type ProductFilterEntry,
  productFiltersFromSearchParams,
  productFiltersToSearchParams,
} from './product-filters'

const createdAt = new Date('2026-12-03T10:00:00.000Z')
const updatedAt = new Date('2026-12-03T18:00:00.000Z')

function makeEntry(
  product: Partial<Product> & Pick<Product, 'id' | 'name'>,
  cost: Partial<ProductFilterEntry['cost']> = {}
): ProductFilterEntry {
  return {
    cost: {
      costCents: 5000,
      costSource: 'recipe',
      incomplete: false,
      lowMargin: false,
      margin: 60,
      ...cost,
    },
    product: {
      active: true,
      category: 'brownies',
      costCents: 5000,
      createdAt,
      description: '',
      emoji: '🍫',
      featured: false,
      fromColor: '#3d1f0d',
      priceCents: 15000,
      sortOrder: 1,
      toColor: '#6b3a22',
      updatedAt,
      ...product,
    },
  }
}

const entries: ProductFilterEntry[] = [
  makeEntry(
    {
      description: '16 mini brownies con toppings a elegir',
      featured: true,
      id: 'mini-brownies-16',
      name: 'Caja Mini Brownies 16 pzs',
      priceCents: 15000,
      sortOrder: 1,
    },
    { margin: 62.5 }
  ),
  makeEntry(
    {
      category: 'cheesecakes',
      id: 'cheesecake-fresa',
      name: 'Cheesecake de fresa',
      priceCents: 22000,
      sortOrder: 2,
    },
    { costSource: 'manual', margin: 40 }
  ),
  makeEntry(
    {
      active: false,
      category: 'galletas',
      id: 'galletas-cafe',
      name: 'Galletas de café',
      priceCents: 9000,
      sortOrder: 3,
    },
    { costSource: 'missing', margin: null }
  ),
  makeEntry(
    {
      category: 'cupcakes',
      description: 'Caja de 6',
      id: 'cupcakes-vainilla',
      name: 'Cupcakes de vainilla',
      priceCents: 12000,
      sortOrder: 4,
    },
    { incomplete: true, lowMargin: true, margin: 31.2 }
  ),
]

describe('product search', () => {
  it('normalizes accents and capitalization', () => {
    expect(normalizeProductSearch('Café ÁRBOL')).toBe('cafe arbol')
    expect(matchesProductSearch(entries[2]!.product, 'CAFE')).toBe(true)
  })

  it('searches name, id, and description', () => {
    expect(matchesProductSearch(entries[0]!.product, '16')).toBe(true)
    expect(matchesProductSearch(entries[0]!.product, 'mini-brownies')).toBe(
      true
    )
    expect(matchesProductSearch(entries[0]!.product, 'toppings')).toBe(true)
  })

  it('matches multiple tokens in any order', () => {
    expect(matchesProductSearch(entries[0]!.product, '16 mini')).toBe(true)
    expect(matchesProductSearch(entries[0]!.product, 'mini 16')).toBe(true)
    expect(matchesProductSearch(entries[0]!.product, 'mini fresa')).toBe(false)
  })

  it('returns true for an empty query', () => {
    expect(matchesProductSearch(entries[0]!.product, '   ')).toBe(true)
  })
})

describe('product filters', () => {
  it('shows active products by default', () => {
    const filtered = filterProductEntries(entries, DEFAULT_PRODUCT_FILTERS)

    expect(filtered.map((entry) => entry.product.id)).not.toContain(
      'galletas-cafe'
    )
    expect(filtered).toHaveLength(3)
  })

  it('filters inactive and all states', () => {
    const inactive = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      state: 'inactive',
    })
    const all = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      state: 'all',
    })

    expect(inactive.map((entry) => entry.product.id)).toEqual(['galletas-cafe'])
    expect(all).toHaveLength(4)
  })

  it('filters one category at a time', () => {
    const filtered = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      category: 'cheesecakes',
    })

    expect(filtered.map((entry) => entry.product.id)).toEqual([
      'cheesecake-fresa',
    ])
  })

  it('filters each cost source and incomplete recipes', () => {
    const recipe = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      cost: 'recipe',
    })
    const manual = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      cost: 'manual',
    })
    const missing = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      cost: 'missing',
      state: 'all',
    })
    const incomplete = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      cost: 'incomplete',
    })

    expect(recipe.map((entry) => entry.product.id)).toEqual([
      'mini-brownies-16',
      'cupcakes-vainilla',
    ])
    expect(manual.map((entry) => entry.product.id)).toEqual([
      'cheesecake-fresa',
    ])
    expect(missing.map((entry) => entry.product.id)).toEqual(['galletas-cafe'])
    expect(incomplete.map((entry) => entry.product.id)).toEqual([
      'cupcakes-vainilla',
    ])
  })

  it('combines search, category, state, cost, margin, and featured filters', () => {
    const filtered = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      category: 'brownies',
      cost: 'recipe',
      featured: true,
      lowMargin: false,
      q: '16',
      state: 'all',
    })

    expect(filtered.map((entry) => entry.product.id)).toEqual([
      'mini-brownies-16',
    ])
  })

  it('filters low-margin and featured products', () => {
    const lowMargin = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      lowMargin: true,
    })
    const featured = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      featured: true,
    })

    expect(lowMargin.map((entry) => entry.product.id)).toEqual([
      'cupcakes-vainilla',
    ])
    expect(featured.map((entry) => entry.product.id)).toEqual([
      'mini-brownies-16',
    ])
  })
})

describe('product sorting', () => {
  it('sorts by menu order by default', () => {
    const filtered = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      state: 'all',
    })

    expect(filtered.map((entry) => entry.product.id)).toEqual([
      'mini-brownies-16',
      'cheesecake-fresa',
      'galletas-cafe',
      'cupcakes-vainilla',
    ])
  })

  it('sorts by name A-Z', () => {
    const filtered = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      order: 'name',
      state: 'all',
    })

    expect(filtered.map((entry) => entry.product.id)).toEqual([
      'mini-brownies-16',
      'cheesecake-fresa',
      'cupcakes-vainilla',
      'galletas-cafe',
    ])
  })

  it('sorts by price in both directions', () => {
    const ascending = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      order: 'price-asc',
      state: 'all',
    })
    const descending = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      order: 'price-desc',
      state: 'all',
    })

    expect(ascending.map((entry) => entry.product.id)).toEqual([
      'galletas-cafe',
      'cupcakes-vainilla',
      'mini-brownies-16',
      'cheesecake-fresa',
    ])
    expect(descending.map((entry) => entry.product.id)).toEqual([
      'cheesecake-fresa',
      'mini-brownies-16',
      'cupcakes-vainilla',
      'galletas-cafe',
    ])
  })

  it('keeps null margins last in both directions', () => {
    const ascending = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      order: 'margin-asc',
      state: 'all',
    })
    const descending = filterProductEntries(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      order: 'margin-desc',
      state: 'all',
    })

    expect(ascending.at(-1)?.product.id).toBe('galletas-cafe')
    expect(descending.at(-1)?.product.id).toBe('galletas-cafe')
    expect(ascending.map((entry) => entry.cost.margin)).toEqual([
      31.2,
      40,
      62.5,
      null,
    ])
    expect(descending.map((entry) => entry.cost.margin)).toEqual([
      62.5,
      40,
      31.2,
      null,
    ])
  })
})

describe('product filter counts', () => {
  it('counts categories after other filters but not the category itself', () => {
    const counts = getProductCategoryCounts(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      category: 'cheesecakes',
      q: 'caja',
    })

    expect(counts).toEqual({
      all: 2,
      brownies: 1,
      cheesecakes: 0,
      cupcakes: 1,
      galletas: 0,
      pasteles: 0,
    })
  })

  it('counts quick filters within the current search and category', () => {
    const counts = getProductQuickCounts(entries, {
      ...DEFAULT_PRODUCT_FILTERS,
      state: 'all',
    })

    expect(counts).toEqual({
      incomplete: 1,
      lowMargin: 1,
      missing: 1,
    })
  })
})

describe('product filter URL state', () => {
  it('parses valid search params', () => {
    expect(
      parseProductFilters({
        categoria: 'cupcakes',
        costo: 'incomplete',
        destacados: '1',
        estado: 'all',
        margen: '1',
        orden: 'margin-desc',
        q: '  caja  ',
      })
    ).toEqual({
      category: 'cupcakes',
      cost: 'incomplete',
      featured: true,
      lowMargin: true,
      order: 'margin-desc',
      q: 'caja',
      state: 'all',
    })
  })

  it('falls back per invalid field and keeps first repeated value', () => {
    expect(
      parseProductFilters({
        categoria: ['brownies', 'cupcakes'],
        costo: 'nope',
        estado: 'archived',
        margen: 'yes',
        orden: 'random',
      })
    ).toEqual({
      ...DEFAULT_PRODUCT_FILTERS,
      category: 'brownies',
    })
  })

  it('reads filters from a URLSearchParams object', () => {
    expect(
      productFiltersFromSearchParams(
        new URLSearchParams('?q=16&categoria=brownies&estado=all')
      )
    ).toEqual({
      ...DEFAULT_PRODUCT_FILTERS,
      category: 'brownies',
      q: '16',
      state: 'all',
    })
  })

  it('omits defaults when serializing filters', () => {
    expect(
      productFiltersToSearchParams(DEFAULT_PRODUCT_FILTERS).toString()
    ).toBe('')
    expect(
      productFiltersToSearchParams({
        category: 'brownies',
        cost: 'missing',
        featured: true,
        lowMargin: false,
        order: 'name',
        q: '16',
        state: 'all',
      }).toString()
    ).toBe(
      'q=16&categoria=brownies&estado=all&costo=missing&destacados=1&orden=name'
    )
  })

  it('detects active filters and compares values', () => {
    expect(hasActiveProductFilters(DEFAULT_PRODUCT_FILTERS)).toBe(false)
    expect(
      hasActiveProductFilters({
        ...DEFAULT_PRODUCT_FILTERS,
        lowMargin: true,
      })
    ).toBe(true)
    expect(
      areProductFiltersEqual(DEFAULT_PRODUCT_FILTERS, {
        ...DEFAULT_PRODUCT_FILTERS,
      })
    ).toBe(true)
  })

  it('keeps a trailing space while typing a multi-word search', () => {
    const typing = { ...DEFAULT_PRODUCT_FILTERS, q: 'mini ' }
    const fromUrl = productFiltersFromSearchParams(
      productFiltersToSearchParams(typing)
    )

    expect(productFiltersToSearchParams(typing).toString()).toBe('q=mini')
    expect(areProductFiltersEqual(fromUrl, typing)).toBe(true)
  })
})
