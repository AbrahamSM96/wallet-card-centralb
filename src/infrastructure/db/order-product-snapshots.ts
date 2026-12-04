import type {
  ProductSnapshot,
  ProductSnapshotProvider,
} from '@/domain/orders/repositories'
import { db } from '@/infrastructure/db/client'
import { products } from '@/infrastructure/db/schema'
import { inArray } from 'drizzle-orm'

import {
  buildCostingIndex,
  loadCostingDataset,
  resolveProductCost,
} from './costing'

/**
 * Resolves catalog name, price and costed value for order snapshots.
 *
 * The cost is the resolved one (recipe or manual); an incomplete recipe
 * yields null so profit is never computed from a partial cost.
 *
 * @param productIds - Product slugs referenced by order lines.
 */
async function getSnapshots(
  productIds: string[]
): Promise<Map<string, ProductSnapshot>> {
  if (productIds.length === 0) return new Map()

  const rows = await db
    .select()
    .from(products)
    .where(inArray(products.id, productIds))
  const dataset = await loadCostingDataset()
  const index = buildCostingIndex(dataset)

  return new Map(
    rows.map((product) => {
      const cost = resolveProductCost(product, dataset, index)
      return [
        product.id,
        {
          active: product.active,
          costCents: cost.incomplete ? null : cost.costCents,
          id: product.id,
          name: product.name,
          priceCents: product.priceCents,
        },
      ] as const
    })
  )
}

export const drizzleProductSnapshotProvider: ProductSnapshotProvider = {
  getSnapshots,
}
