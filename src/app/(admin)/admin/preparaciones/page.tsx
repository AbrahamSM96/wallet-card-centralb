import { PreparationListTemplate } from '@/components/templates/preparation-list-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  buildCostingIndex,
  loadCostingDataset,
  resolvePreparationCost,
} from '@/infrastructure/db/costing'

/** Renders preparations with live total and yield-unit costs. */
export default async function PreparationsPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const dataset = await loadCostingDataset()
  const index = buildCostingIndex(dataset)
  const items = dataset.preparations.map((preparation) => ({
    cost: resolvePreparationCost(preparation, dataset, index),
    preparation,
    usageCount: dataset.productRecipeItems.filter(
      (item) => item.preparationId === preparation.id
    ).length,
  }))

  return (
    <PreparationListTemplate
      items={items}
      totalCount={dataset.preparations.length}
    />
  )
}
