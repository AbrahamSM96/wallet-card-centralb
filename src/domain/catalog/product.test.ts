import { describe, expect, it } from 'vitest'

import {
  buildCatalogImportPlan,
  diffImportedProduct,
  marginPercent,
  MAX_PRODUCT_AMOUNT_PESOS,
  type Product,
  productFormSchema,
  productImportRowSchema,
  slugify,
  toPublicProduct,
  toPublicProductsPayload,
} from './product'

const baseProduct: Product = {
  active: true,
  category: 'brownies',
  costCents: 5000,
  createdAt: new Date('2026-12-03T10:00:00.000Z'),
  description: '16 mini brownies con toppings a elegir',
  emoji: '🍫',
  featured: true,
  fromColor: '#3d1f0d',
  id: 'mini-brownies-16',
  name: 'Caja Mini Brownies 16 pzs',
  priceCents: 15000,
  sortOrder: 1,
  toColor: '#6b3a22',
  updatedAt: new Date('2026-12-03T18:00:00.000Z'),
}

describe('public catalog products', () => {
  it('never exposes costs or internal timestamps', () => {
    const publicProduct = toPublicProduct(baseProduct)
    const serialized = JSON.stringify(publicProduct)

    expect(publicProduct).toEqual({
      category: 'brownies',
      description: baseProduct.description,
      emoji: '🍫',
      featured: true,
      from_color: '#3d1f0d',
      id: 'mini-brownies-16',
      name: 'Caja Mini Brownies 16 pzs',
      price: 150,
      to_color: '#6b3a22',
    })
    expect(serialized).not.toContain('cost')
    expect(serialized).not.toContain('createdAt')
    expect(serialized).not.toContain('updatedAt')
  })

  it('excludes inactive products and sorts by menu order', () => {
    const payload = toPublicProductsPayload([
      { ...baseProduct, id: 'last', sortOrder: 9 },
      {
        ...baseProduct,
        active: false,
        id: 'inactive',
        sortOrder: 0,
      },
      { ...baseProduct, id: 'first', sortOrder: 1 },
    ])

    expect(payload.products.map((product) => product.id)).toEqual([
      'first',
      'last',
    ])
    expect(payload.updatedAt).toBe('2026-12-03T18:00:00.000Z')
  })

  it('uses an epoch timestamp when the catalog is empty', () => {
    expect(toPublicProductsPayload([]).updatedAt).toBe(
      '1970-01-01T00:00:00.000Z'
    )
  })
})

describe('marginPercent', () => {
  it('returns null when cost was not captured', () => {
    expect(marginPercent(15000, null)).toBeNull()
  })

  it('returns null when price is zero', () => {
    expect(marginPercent(0, 1000)).toBeNull()
  })

  it('rounds profit margin to one decimal', () => {
    expect(marginPercent(15000, 5000)).toBe(66.7)
  })
})

describe('slugify', () => {
  it('removes accents and normalizes spaces', () => {
    expect(slugify('Caja  Corazón Ñoño 16 pzs')).toBe(
      'caja-corazon-nono-16-pzs'
    )
  })
})

describe('catalog product schemas', () => {
  it('parses CSV prices into integer cents', () => {
    const parsed = productImportRowSchema.parse({
      active: 'TRUE',
      category: 'brownies',
      description: 'Caja de brownies',
      emoji: '🍫',
      featured: '',
      from_color: '#3D1F0D',
      id: 'mini-brownies-16',
      name: 'Caja Mini Brownies 16 pzs',
      price: '150.25',
      to_color: '#6b3a22',
    })

    expect(parsed.priceCents).toBe(15025)
    expect(parsed.fromColor).toBe('#3d1f0d')
    expect(parsed.featured).toBe(false)
  })

  const formInput = {
    active: 'on',
    category: 'brownies',
    cost: '',
    description: '',
    emoji: '',
    featured: 'on',
    fromColor: '#3d1f0d',
    id: 'mini-brownies-16',
    name: 'Caja Mini Brownies 16 pzs',
    price: '150',
    sortOrder: '1',
    toColor: '#6b3a22',
  }

  it('accepts an empty cost but rejects more than two decimals', () => {
    expect(productFormSchema.safeParse(formInput).success).toBe(true)
    expect(
      productFormSchema.safeParse({ ...formInput, cost: '10.999' }).success
    ).toBe(false)
  })

  it('rejects prices and costs above the amount cap', () => {
    expect(
      productFormSchema.safeParse({
        ...formInput,
        cost: String(MAX_PRODUCT_AMOUNT_PESOS),
        price: String(MAX_PRODUCT_AMOUNT_PESOS),
      }).success
    ).toBe(true)
    expect(
      productFormSchema.safeParse({
        ...formInput,
        price: String(MAX_PRODUCT_AMOUNT_PESOS + 1),
      }).success
    ).toBe(false)
    expect(
      productFormSchema.safeParse({
        ...formInput,
        cost: String(MAX_PRODUCT_AMOUNT_PESOS + 1),
      }).success
    ).toBe(false)
    expect(
      productImportRowSchema.safeParse({
        active: 'TRUE',
        category: 'brownies',
        description: '',
        emoji: '',
        featured: '',
        from_color: '#3d1f0d',
        id: 'mini-brownies-16',
        name: 'Caja Mini Brownies 16 pzs',
        price: String(MAX_PRODUCT_AMOUNT_PESOS + 1),
        to_color: '#6b3a22',
      }).success
    ).toBe(false)
  })
})

describe('buildCatalogImportPlan', () => {
  const incoming = {
    active: baseProduct.active,
    category: baseProduct.category,
    description: baseProduct.description,
    emoji: baseProduct.emoji,
    featured: baseProduct.featured,
    fromColor: baseProduct.fromColor,
    id: baseProduct.id,
    name: baseProduct.name,
    priceCents: baseProduct.priceCents,
    sortOrder: baseProduct.sortOrder,
    toColor: baseProduct.toColor,
  }

  it('treats cost-only differences as unchanged', () => {
    const plan = buildCatalogImportPlan([baseProduct], [incoming])

    expect(plan.unchanged).toEqual([incoming])
    expect(plan.created).toEqual([])
    expect(plan.updated).toEqual([])
  })

  it('classifies new, changed, and omitted products', () => {
    const plan = buildCatalogImportPlan(
      [
        baseProduct,
        { ...baseProduct, id: 'removed', sortOrder: 2 },
        { ...baseProduct, id: 'changed-product', sortOrder: 4 },
      ],
      [
        incoming,
        {
          ...incoming,
          id: 'new-product',
          name: 'Nuevo producto',
          sortOrder: 3,
        },
        {
          ...incoming,
          id: 'changed-product',
          priceCents: 9999,
          sortOrder: 4,
        },
      ]
    )

    expect(plan.unchanged.map((product) => product.id)).toEqual([
      'mini-brownies-16',
    ])
    expect(plan.created.map((product) => product.id)).toEqual(['new-product'])
    expect(plan.updated.map((product) => product.id)).toEqual([
      'changed-product',
    ])
    expect(plan.missingFromCsv.map((product) => product.id)).toEqual([
      'removed',
    ])
  })

  it('lists each changed field for a reimport', () => {
    const changes = diffImportedProduct(baseProduct, {
      ...incoming,
      active: false,
      name: 'Caja Mini Brownies 12 pzs',
      priceCents: 12000,
    })

    expect(changes).toEqual([
      { field: 'active', from: 'true', to: 'false' },
      {
        field: 'name',
        from: 'Caja Mini Brownies 16 pzs',
        to: 'Caja Mini Brownies 12 pzs',
      },
      { field: 'price', from: '150', to: '120' },
    ])
  })
})
