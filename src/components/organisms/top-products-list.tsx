import type { TopProduct } from '@/domain/reports/sales'
import { formatPesos } from '@/lib/money'

type TopProductsListProps = {
  products: TopProduct[]
}

/**
 * Lists the best-selling products of the month, ranked by revenue.
 *
 * @param props - Ranked products.
 * @param props.products - Top products, best first.
 */
export function TopProductsList({
  products,
}: TopProductsListProps): React.JSX.Element {
  if (products.length === 0) {
    return <p className="text-cacao">Sin ventas este mes.</p>
  }

  return (
    <ol className="grid gap-2">
      {products.map((product, index) => (
        <li
          className="flex items-center gap-3 rounded-[20px] border border-cacao/20 bg-white p-3"
          key={product.productId ?? `custom:${product.name}`}
        >
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-crema text-sm font-semibold text-chocolate"
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{product.name}</p>
            <p className="text-sm text-cacao">
              {product.quantity === 1
                ? '1 pieza'
                : `${product.quantity} piezas`}
            </p>
          </div>
          <p className="shrink-0 font-semibold">
            {formatPesos(product.revenueCents)}
          </p>
        </li>
      ))}
    </ol>
  )
}
