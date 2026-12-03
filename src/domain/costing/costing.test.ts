import type { Product } from '@/domain/catalog/product'
import { describe, expect, it } from 'vitest'

import {
  baseUnitForPurchaseUnit,
  calculatePreparationCost,
  calculateProductCost,
  supplyUnitCostCents,
  toBaseQuantity,
} from './costing'
import type {
  CostingSettings,
  Preparation,
  PreparationItem,
  ProductRecipeItem,
  Supply,
} from './types'

const createdAt = new Date('2026-12-03T10:00:00.000Z')
const updatedAt = new Date('2026-12-03T18:00:00.000Z')

const flour: Supply = {
  active: true,
  baseUnit: 'g',
  createdAt,
  id: 'flour',
  kind: 'ingredient',
  name: 'Harina',
  notes: null,
  purchasePriceCents: 2800,
  purchaseQuantity: 1,
  purchaseUnit: 'kg',
  updatedAt,
}

const chocolate: Supply = {
  ...flour,
  id: 'chocolate',
  name: 'Chocolate',
  purchasePriceCents: 18000,
}

const egg: Supply = {
  ...flour,
  baseUnit: 'pc',
  id: 'egg',
  name: 'Huevo',
  purchasePriceCents: 9000,
  purchaseQuantity: 30,
  purchaseUnit: 'pc',
}

const box: Supply = {
  ...flour,
  baseUnit: 'pc',
  id: 'box',
  kind: 'packaging',
  name: 'Caja 16 minis',
  purchasePriceCents: 35000,
  purchaseQuantity: 50,
  purchaseUnit: 'pc',
}

const masa: Preparation = {
  active: true,
  createdAt,
  id: 'masa',
  name: 'Masa de brownie',
  notes: null,
  updatedAt,
  wastePercent: 5,
  yieldLabel: 'mini brownie',
  yieldQuantity: 48,
  yieldUnit: 'pc',
}

const masaItems: PreparationItem[] = [
  { id: 'masa-flour', preparationId: 'masa', quantity: 500, supplyId: 'flour' },
  {
    id: 'masa-chocolate',
    preparationId: 'masa',
    quantity: 300,
    supplyId: 'chocolate',
  },
  { id: 'masa-egg', preparationId: 'masa', quantity: 6, supplyId: 'egg' },
]

const suppliesById = new Map([
  [flour.id, flour],
  [chocolate.id, chocolate],
  [egg.id, egg],
  [box.id, box],
])
const preparationsById = new Map([[masa.id, masa]])
const preparationItemsByPreparationId = new Map([[masa.id, masaItems]])

const settings: CostingSettings = {
  minMarginPercent: 40,
  overheadPercent: 0,
}

const baseProduct: Product = {
  active: true,
  category: 'brownies',
  costCents: 6000,
  createdAt,
  description: '16 mini brownies',
  emoji: '🍫',
  featured: true,
  fromColor: '#3d1f0d',
  id: 'mini-brownies-16',
  name: 'Caja Mini Brownies 16 pzs',
  priceCents: 11500,
  sortOrder: 1,
  toColor: '#6b3a22',
  updatedAt,
}

const recipe: ProductRecipeItem[] = [
  {
    id: 'recipe-masa',
    preparationId: 'masa',
    productId: baseProduct.id,
    quantity: 16,
    supplyId: null,
  },
  {
    id: 'recipe-chocolate',
    preparationId: null,
    productId: baseProduct.id,
    quantity: 40,
    supplyId: 'chocolate',
  },
  {
    id: 'recipe-box',
    preparationId: null,
    productId: baseProduct.id,
    quantity: 1,
    supplyId: 'box',
  },
]

describe('unit conversions', () => {
  it('converts purchase units to their compatible base unit', () => {
    expect(baseUnitForPurchaseUnit('kg')).toBe('g')
    expect(baseUnitForPurchaseUnit('g')).toBe('g')
    expect(baseUnitForPurchaseUnit('l')).toBe('ml')
    expect(baseUnitForPurchaseUnit('ml')).toBe('ml')
    expect(baseUnitForPurchaseUnit('pc')).toBe('pc')
  })

  it('multiplies kilograms and liters by one thousand', () => {
    expect(toBaseQuantity(1, 'kg')).toBe(1000)
    expect(toBaseQuantity(1.5, 'l')).toBe(1500)
    expect(toBaseQuantity(2.5, 'pc')).toBe(2.5)
  })
})

describe('supply unit cost', () => {
  it('calculates cents per base unit from the purchase presentation', () => {
    expect(supplyUnitCostCents(flour)).toBe(2.8)
    expect(supplyUnitCostCents(chocolate)).toBe(18)
    expect(supplyUnitCostCents(egg)).toBe(300)
    expect(supplyUnitCostCents(box)).toBe(700)
  })
})

describe('preparation cost', () => {
  it('applies waste and divides by yield without rounding the line total', () => {
    const cost = calculatePreparationCost(masa, masaItems, suppliesById)

    expect(cost.totalCostCents).toBe(8600)
    expect(cost.unitCostCents).toBeCloseTo(188.125, 6)
    expect(cost.lines).toHaveLength(3)
    expect(cost.incomplete).toBe(false)
  })

  it('marks a preparation without supplies as incomplete', () => {
    const cost = calculatePreparationCost(masa, [], suppliesById)

    expect(cost.totalCostCents).toBe(0)
    expect(cost.unitCostCents).toBe(0)
    expect(cost.lines).toEqual([])
    expect(cost.incomplete).toBe(true)
  })

  it('marks a preparation with a zero-price supply as incomplete', () => {
    const freeFlour = { ...flour, purchasePriceCents: 0 }
    const cost = calculatePreparationCost(
      masa,
      masaItems,
      new Map([...suppliesById, [flour.id, freeFlour]])
    )

    expect(cost.totalCostCents).toBe(7200)
    expect(cost.incomplete).toBe(true)
  })

  it('keeps costing an inactive supply and marks its line', () => {
    const inactiveFlour = { ...flour, active: false }
    const cost = calculatePreparationCost(
      masa,
      masaItems,
      new Map([...suppliesById, [flour.id, inactiveFlour]])
    )

    expect(cost.totalCostCents).toBe(8600)
    expect(
      cost.lines.find((line) => line.supplyId === 'flour')?.supplyActive
    ).toBe(false)
  })
})

describe('product cost', () => {
  it('mixes supplies and preparations, then rounds only the final total', () => {
    const cost = calculateProductCost(
      baseProduct,
      recipe,
      suppliesById,
      preparationsById,
      preparationItemsByPreparationId,
      settings
    )

    expect(cost.costSource).toBe('recipe')
    expect(cost.breakdown.map((line) => line.kind)).toEqual([
      'preparation',
      'supply',
      'supply',
    ])
    expect(cost.calculatedCostCents).toBe(4430)
    expect(cost.costCents).toBe(4430)
    expect(cost.profitCents).toBe(7070)
    expect(cost.margin).toBe(61.5)
    expect(cost.incomplete).toBe(false)
    expect(cost.lowMargin).toBe(false)
  })

  it('marks a recipe with an empty preparation as incomplete', () => {
    const emptyPreparationItems = new Map([[masa.id, []]])
    const cost = calculateProductCost(
      baseProduct,
      [recipe[0] as ProductRecipeItem],
      suppliesById,
      preparationsById,
      emptyPreparationItems,
      settings
    )

    expect(cost.costSource).toBe('recipe')
    expect(cost.costCents).toBe(0)
    expect(cost.breakdown).toHaveLength(1)
    expect(cost.incomplete).toBe(true)
    expect(cost.lowMargin).toBe(false)
  })

  it('marks a recipe with a zero-price supply as incomplete', () => {
    const freeChocolate = { ...chocolate, purchasePriceCents: 0 }
    const cost = calculateProductCost(
      baseProduct,
      recipe,
      new Map([...suppliesById, [chocolate.id, freeChocolate]]),
      preparationsById,
      preparationItemsByPreparationId,
      settings
    )

    expect(cost.incomplete).toBe(true)
  })

  it('marks a recipe with an unresolved row as incomplete', () => {
    const cost = calculateProductCost(
      baseProduct,
      [
        {
          id: 'missing',
          preparationId: null,
          productId: baseProduct.id,
          quantity: 1,
          supplyId: 'does-not-exist',
        },
      ],
      suppliesById,
      preparationsById,
      preparationItemsByPreparationId,
      settings
    )

    expect(cost.costSource).toBe('recipe')
    expect(cost.costCents).toBe(0)
    expect(cost.breakdown).toEqual([])
    expect(cost.incomplete).toBe(true)
  })

  it('applies overhead to the final calculated cost', () => {
    const cost = calculateProductCost(
      baseProduct,
      recipe,
      suppliesById,
      preparationsById,
      preparationItemsByPreparationId,
      { ...settings, overheadPercent: 10 }
    )

    expect(cost.calculatedCostCents).toBe(4873)
    expect(cost.margin).toBe(57.6)
  })

  it('marks a recipe line as inactive when an ingredient is inactive', () => {
    const inactiveFlour = { ...flour, active: false }
    const cost = calculateProductCost(
      baseProduct,
      recipe,
      new Map([...suppliesById, [flour.id, inactiveFlour]]),
      preparationsById,
      preparationItemsByPreparationId,
      settings
    )

    expect(cost.breakdown[0]?.inactive).toBe(true)
    expect(cost.calculatedCostCents).toBe(4430)
  })

  it('falls back to the manual cost when there is no recipe', () => {
    const cost = calculateProductCost(
      baseProduct,
      [],
      suppliesById,
      preparationsById,
      preparationItemsByPreparationId,
      settings
    )

    expect(cost.costSource).toBe('manual')
    expect(cost.costCents).toBe(6000)
    expect(cost.breakdown).toEqual([])
    expect(cost.incomplete).toBe(false)
    expect(cost.profitCents).toBe(5500)
  })

  it('reports missing cost without a recipe or manual cost', () => {
    const cost = calculateProductCost(
      { ...baseProduct, costCents: null },
      [],
      suppliesById,
      preparationsById,
      preparationItemsByPreparationId,
      settings
    )

    expect(cost.costSource).toBe('missing')
    expect(cost.costCents).toBeNull()
    expect(cost.margin).toBeNull()
    expect(cost.profitCents).toBeNull()
    expect(cost.incomplete).toBe(false)
    expect(cost.lowMargin).toBe(false)
  })

  it('flags margin below the configured minimum', () => {
    const cost = calculateProductCost(
      baseProduct,
      recipe,
      suppliesById,
      preparationsById,
      preparationItemsByPreparationId,
      { ...settings, minMarginPercent: 80 }
    )

    expect(cost.lowMargin).toBe(true)
  })
})
