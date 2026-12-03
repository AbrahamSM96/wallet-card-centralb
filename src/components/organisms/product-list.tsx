import { ProductCard } from '@/components/molecules/product-card'
import {
  type Product,
  PRODUCT_CATEGORIES,
  type ProductCategory,
} from '@/domain/catalog/product'

type ProductListProps = {
  products: Product[]
}

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  brownies: 'Brownies',
  cheesecakes: 'Cheesecakes',
  cupcakes: 'Cupcakes',
  galletas: 'Galletas',
  pasteles: 'Pasteles',
}

/**
 * Renders the catalog grouped by category in menu order.
 *
 * @param props - Products to display.
 * @param props.products - Catalog products already filtered by the page.
 */
export function ProductList({ products }: ProductListProps): React.JSX.Element {
  if (products.length === 0) {
    return (
      <p className="rounded-[20px] border border-dashed border-cacao/30 p-8 text-center text-cacao">
        No hay productos que coincidan con el filtro.
      </p>
    )
  }

  return (
    <div className="space-y-8">
      {PRODUCT_CATEGORIES.map((category) => {
        const categoryProducts = products.filter(
          (product) => product.category === category
        )
        if (categoryProducts.length === 0) return null

        return (
          <section className="space-y-3" key={category}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">
                {CATEGORY_LABELS[category]}
              </h2>
              <span className="text-sm text-cacao">
                {categoryProducts.length}{' '}
                {categoryProducts.length === 1 ? 'producto' : 'productos'}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {categoryProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
