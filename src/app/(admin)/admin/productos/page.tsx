import { ProductListTemplate } from '@/components/templates/product-list-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { listProducts } from '@/infrastructure/db/products'

type ProductsPageProps = {
  searchParams: Promise<{ 'sin-costo'?: string | string[] }>
}

/**
 * Renders the catalog grouped by category with a missing-cost filter.
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted URL search parameters.
 */
export default async function ProductsPage({
  searchParams,
}: ProductsPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const query = await searchParams
  const onlyMissingCost = query['sin-costo'] === '1'
  const products = await listProducts()
  const missingCostCount = products.filter(
    (product) => product.costCents === null
  ).length
  const visibleProducts = onlyMissingCost
    ? products.filter((product) => product.costCents === null)
    : products

  return (
    <ProductListTemplate
      missingCostCount={missingCostCount}
      onlyMissingCost={onlyMissingCost}
      products={visibleProducts}
      totalCount={products.length}
    />
  )
}
