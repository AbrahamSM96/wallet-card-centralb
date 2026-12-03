import type { Product } from '@/domain/catalog/product'
import {
  calculatePreparationCost,
  calculateProductCost,
  type CostingIndex,
  indexCostingData,
} from '@/domain/costing/costing'
import type {
  CostingSettings,
  Preparation,
  PreparationCost,
  PreparationItem,
  ProductCostSummary,
  ProductRecipeItem,
  Supply,
} from '@/domain/costing/types'
import { db } from '@/infrastructure/db/client'
import { settings } from '@/infrastructure/db/schema'
import { eq } from 'drizzle-orm'

import { listPreparationItems, listPreparations } from './preparations'
import { listProductRecipeItems } from './product-recipes'
import { listSupplies } from './supplies'

export type CostingDataset = {
  preparationItems: PreparationItem[]
  preparations: Preparation[]
  productRecipeItems: ProductRecipeItem[]
  settings: CostingSettings
  supplies: Supply[]
}

const DEFAULT_COSTING_SETTINGS: CostingSettings = {
  minMarginPercent: 40,
  overheadPercent: 0,
}

/** Loads every entity needed to calculate current recipe costs. */
export async function loadCostingDataset(): Promise<CostingDataset> {
  const [
    settingsRows,
    supplies,
    preparations,
    preparationItems,
    productRecipeItems,
  ] = await Promise.all([
    db
      .select({
        minMarginPercent: settings.minMarginPercent,
        overheadPercent: settings.overheadPercent,
      })
      .from(settings)
      .where(eq(settings.id, 1))
      .limit(1),
    listSupplies(),
    listPreparations(),
    listPreparationItems(),
    listProductRecipeItems(),
  ])

  return {
    preparationItems,
    preparations,
    productRecipeItems,
    settings: settingsRows[0] ?? DEFAULT_COSTING_SETTINGS,
    supplies,
  }
}

/**
 * Builds lookup maps once for a costing dataset.
 *
 * @param dataset - Loaded costing entities.
 */
export function buildCostingIndex(dataset: CostingDataset): CostingIndex {
  return indexCostingData(
    dataset.supplies,
    dataset.preparations,
    dataset.preparationItems
  )
}

/**
 * Calculates one preparation with the dataset's current supply prices.
 *
 * @param preparation - Preparation being evaluated.
 * @param dataset - Loaded costing entities.
 * @param index - Reusable lookup maps.
 */
export function resolvePreparationCost(
  preparation: Preparation,
  dataset: CostingDataset,
  index: CostingIndex
): PreparationCost {
  return calculatePreparationCost(
    preparation,
    index.preparationItemsByPreparationId.get(preparation.id) ?? [],
    index.suppliesById
  )
}

/**
 * Calculates one product with the dataset's current recipes and settings.
 *
 * @param product - Product being evaluated.
 * @param dataset - Loaded costing entities.
 * @param index - Reusable lookup maps.
 */
export function resolveProductCost(
  product: Product,
  dataset: CostingDataset,
  index: CostingIndex
): ProductCostSummary {
  return calculateProductCost(
    product,
    dataset.productRecipeItems.filter((item) => item.productId === product.id),
    index.suppliesById,
    index.preparationsById,
    index.preparationItemsByPreparationId,
    dataset.settings
  )
}
