import { SupplyListTemplate } from '@/components/templates/supply-list-template'
import { supplyUnitCostCents } from '@/domain/costing/costing'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { loadCostingDataset } from '@/infrastructure/db/costing'

/** Renders supplies grouped by kind with unit costs and usage counts. */
export default async function SuppliesPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const dataset = await loadCostingDataset()
  const items = dataset.supplies.map((supply) => ({
    supply,
    unitCostCents: supplyUnitCostCents(supply),
    usageCount:
      dataset.preparationItems.filter((item) => item.supplyId === supply.id)
        .length +
      dataset.productRecipeItems.filter((item) => item.supplyId === supply.id)
        .length,
  }))

  return (
    <SupplyListTemplate items={items} totalCount={dataset.supplies.length} />
  )
}
