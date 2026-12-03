import { ProductListTemplate } from '@/components/templates/product-list-template'
import { parseProductFilters } from '@/domain/catalog/product-filters'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  buildCostingIndex,
  loadCostingDataset,
  resolveProductCost,
} from '@/infrastructure/db/costing'
import { listProducts } from '@/infrastructure/db/products'

type ProductsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders the catalog with recipe costs and validated filter state.
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted URL search parameters.
 */
export default async function ProductsPage({
  searchParams,
}: ProductsPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const initialFilters = parseProductFilters(await searchParams)
  const [products, dataset] = await Promise.all([
    listProducts(),
    loadCostingDataset(),
  ])
  const index = buildCostingIndex(dataset)
  const entries = products.map((product) => ({
    cost: resolveProductCost(product, dataset, index),
    product,
  }))

  return (
    <ProductListTemplate entries={entries} initialFilters={initialFilters} />
  )
}
