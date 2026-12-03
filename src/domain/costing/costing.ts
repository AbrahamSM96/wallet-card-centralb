import { marginPercent, type Product } from '@/domain/catalog/product'

import type {
  BaseUnit,
  CostingSettings,
  Preparation,
  PreparationCost,
  PreparationCostLine,
  PreparationItem,
  ProductCostSummary,
  ProductRecipeItem,
  PurchaseUnit,
  RecipeCostLine,
  Supply,
} from './types'

export const BASE_UNIT_BY_PURCHASE_UNIT: Record<PurchaseUnit, BaseUnit> = {
  g: 'g',
  kg: 'g',
  l: 'ml',
  ml: 'ml',
  pc: 'pc',
}

export const PURCHASE_UNITS_BY_BASE_UNIT: Record<BaseUnit, PurchaseUnit[]> = {
  g: ['kg', 'g'],
  ml: ['l', 'ml'],
  pc: ['pc'],
}

export type CostingIndex = {
  preparationItemsByPreparationId: Map<string, PreparationItem[]>
  preparationsById: Map<string, Preparation>
  suppliesById: Map<string, Supply>
}

/**
 * Indexes costing entities for repeated unit-cost and recipe lookups.
 *
 * @param supplies - All supplies, including inactive ones.
 * @param preparations - All preparations, including inactive ones.
 * @param preparationItems - Supply rows grouped for preparation lookups.
 */
export function indexCostingData(
  supplies: Supply[],
  preparations: Preparation[],
  preparationItems: PreparationItem[]
): CostingIndex {
  const preparationItemsByPreparationId = new Map<string, PreparationItem[]>()

  for (const item of preparationItems) {
    const current = preparationItemsByPreparationId.get(item.preparationId)
    if (current) {
      current.push(item)
    } else {
      preparationItemsByPreparationId.set(item.preparationId, [item])
    }
  }

  return {
    preparationItemsByPreparationId,
    preparationsById: new Map(
      preparations.map((preparation) => [preparation.id, preparation])
    ),
    suppliesById: new Map(supplies.map((supply) => [supply.id, supply])),
  }
}

/**
 * Returns the base unit that a purchase unit converts to.
 *
 * @param purchaseUnit - Unit used when buying the supply.
 */
export function baseUnitForPurchaseUnit(purchaseUnit: PurchaseUnit): BaseUnit {
  return BASE_UNIT_BY_PURCHASE_UNIT[purchaseUnit]
}

/**
 * Converts a purchased quantity into the supply base unit.
 *
 * @param quantity - Amount in the purchase unit.
 * @param purchaseUnit - Unit used when buying the supply.
 */
export function toBaseQuantity(
  quantity: number,
  purchaseUnit: PurchaseUnit
): number {
  const factor = purchaseUnit === 'kg' || purchaseUnit === 'l' ? 1000 : 1
  return quantity * factor
}

/**
 * Returns how many base units one purchase contains.
 *
 * @param supply - Supply with its current purchase presentation.
 */
export function supplyBaseQuantity(supply: Supply): number {
  return toBaseQuantity(supply.purchaseQuantity, supply.purchaseUnit)
}

/**
 * Returns the cost of one base unit in cents, without rounding.
 *
 * @param supply - Supply with its current purchase presentation.
 */
export function supplyUnitCostCents(supply: Supply): number {
  return supply.purchasePriceCents / supplyBaseQuantity(supply)
}

/**
 * Calculates a preparation total and its cost per yield unit.
 *
 * Waste is applied to the whole preparation and rounding is intentionally left
 * to the product-level total.
 *
 * @param preparation - Preparation definition.
 * @param items - Supplies and quantities used by the preparation.
 * @param suppliesById - Supply lookup used to resolve unit costs.
 */
export function calculatePreparationCost(
  preparation: Preparation,
  items: PreparationItem[],
  suppliesById: Map<string, Supply>
): PreparationCost {
  const lines: PreparationCostLine[] = []
  let incomplete = items.length === 0

  for (const item of items) {
    const supply = suppliesById.get(item.supplyId)
    if (!supply) {
      incomplete = true
      continue
    }

    const unitCostCents = supplyUnitCostCents(supply)
    if (supply.purchasePriceCents === 0) incomplete = true
    lines.push({
      lineCostCents: item.quantity * unitCostCents,
      quantity: item.quantity,
      supplyActive: supply.active,
      supplyId: supply.id,
      supplyName: supply.name,
      unit: supply.baseUnit,
      unitCostCents,
    })
  }

  const totalCostCents = lines.reduce(
    (total, line) => total + line.lineCostCents,
    0
  )
  const yieldQuantity = preparation.yieldQuantity

  return {
    incomplete: incomplete || lines.length === 0,
    lines,
    totalCostCents,
    unitCostCents:
      (totalCostCents * (1 + preparation.wastePercent / 100)) / yieldQuantity,
  }
}

/**
 * Resolves the effective product cost, margin, and recipe breakdown.
 *
 * A recipe always wins over the manual cost. Without a recipe, the manual cost
 * is the fallback; without either, the product is reported as missing cost.
 *
 * @param product - Product whose price and manual cost are being evaluated.
 * @param recipeItems - Recipe rows configured for the product.
 * @param suppliesById - Supply lookup used to resolve unit costs.
 * @param preparationsById - Preparation lookup used by recipe rows.
 * @param preparationItemsByPreparationId - Items grouped by preparation.
 * @param settings - Overhead and minimum-margin configuration.
 */
export function calculateProductCost(
  product: Pick<Product, 'costCents' | 'priceCents'>,
  recipeItems: ProductRecipeItem[],
  suppliesById: Map<string, Supply>,
  preparationsById: Map<string, Preparation>,
  preparationItemsByPreparationId: Map<string, PreparationItem[]>,
  settings: CostingSettings
): ProductCostSummary {
  const breakdown: RecipeCostLine[] = []
  let incomplete = false
  let recipeTotalCents = 0

  for (const item of recipeItems) {
    if (item.supplyId) {
      const supply = suppliesById.get(item.supplyId)
      if (!supply) {
        incomplete = true
        continue
      }

      const unitCostCents = supplyUnitCostCents(supply)
      if (supply.purchasePriceCents === 0) incomplete = true
      breakdown.push({
        inactive: !supply.active,
        kind: 'supply',
        lineCostCents: item.quantity * unitCostCents,
        name: supply.name,
        quantity: item.quantity,
        referenceId: supply.id,
        unit: supply.baseUnit,
        unitCostCents,
      })
      recipeTotalCents += item.quantity * unitCostCents
      continue
    }

    if (!item.preparationId) {
      incomplete = true
      continue
    }
    const preparation = preparationsById.get(item.preparationId)
    if (!preparation) {
      incomplete = true
      continue
    }

    const preparationCost = calculatePreparationCost(
      preparation,
      preparationItemsByPreparationId.get(preparation.id) ?? [],
      suppliesById
    )
    if (preparationCost.incomplete) incomplete = true
    breakdown.push({
      inactive:
        !preparation.active ||
        preparationCost.lines.some((line) => !line.supplyActive),
      kind: 'preparation',
      lineCostCents: item.quantity * preparationCost.unitCostCents,
      name: preparation.name,
      quantity: item.quantity,
      referenceId: preparation.id,
      unit: preparation.yieldUnit,
      unitCostCents: preparationCost.unitCostCents,
    })
    recipeTotalCents += item.quantity * preparationCost.unitCostCents
  }

  const hasRecipe = recipeItems.length > 0
  const calculatedCostCents = hasRecipe
    ? Math.round(recipeTotalCents * (1 + settings.overheadPercent / 100))
    : null
  const costCents = hasRecipe ? calculatedCostCents : product.costCents
  const costSource = hasRecipe
    ? 'recipe'
    : product.costCents === null
      ? 'missing'
      : 'manual'
  const margin =
    costCents === null ? null : marginPercent(product.priceCents, costCents)

  return {
    breakdown,
    calculatedCostCents,
    costCents,
    costSource,
    incomplete: hasRecipe && (incomplete || breakdown.length === 0),
    lowMargin: margin !== null && margin < settings.minMarginPercent,
    margin,
    profitCents: costCents === null ? null : product.priceCents - costCents,
  }
}
