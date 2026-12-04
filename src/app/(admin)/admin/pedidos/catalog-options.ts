import type { OrderCatalogOption } from '@/components/organisms/order-form-model'
import {
  buildCostingIndex,
  loadCostingDataset,
  resolveProductCost,
} from '@/infrastructure/db/costing'
import { listProducts } from '@/infrastructure/db/products'

/**
 * Loads the catalog for the order form, with each product's effective cost.
 */
export async function loadOrderCatalogOptions(): Promise<OrderCatalogOption[]> {
  const [products, dataset] = await Promise.all([
    listProducts(),
    loadCostingDataset(),
  ])
  const index = buildCostingIndex(dataset)
  return products.map((product) => ({
    active: product.active,
    costCents: resolveProductCost(product, dataset, index).costCents,
    description: product.description,
    emoji: product.emoji,
    id: product.id,
    name: product.name,
    priceCents: product.priceCents,
  }))
}
