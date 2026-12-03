import { ActionLink } from '@/components/atoms/action-link'
import { PageHeader } from '@/components/molecules/page-header'
import { ProductList } from '@/components/organisms/product-list'
import type { Product } from '@/domain/catalog/product'

type ProductListTemplateProps = {
  missingCostCount: number
  onlyMissingCost: boolean
  products: Product[]
  totalCount: number
}

/**
 * Composes the catalog list, missing-cost notice, and filters.
 *
 * @param props - Catalog products and filter state.
 * @param props.missingCostCount - Products without a captured cost.
 * @param props.onlyMissingCost - Whether the missing-cost filter is active.
 * @param props.products - Visible products.
 * @param props.totalCount - Total catalog products before filtering.
 */
export function ProductListTemplate({
  missingCostCount,
  onlyMissingCost,
  products,
  totalCount,
}: ProductListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink href="/admin/productos/nuevo">Nuevo producto</ActionLink>
        }
        description={`${totalCount} productos en el catálogo. Edita precios, costos y visibilidad.`}
        eyebrow="Catálogo"
        title="Productos"
      />
      <div
        className={
          missingCostCount > 0
            ? 'rounded-2xl border border-caramelo/40 bg-caramelo/15 p-4 text-sm'
            : 'rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900'
        }
      >
        {missingCostCount > 0 ? (
          <>
            <p className="font-semibold">
              {missingCostCount}{' '}
              {missingCostCount === 1
                ? 'producto no tiene costo capturado'
                : 'productos no tienen costo capturado'}
              .
            </p>
            <p className="mt-1 text-cacao">
              Captura el costo para calcular el margen real de cada producto.
            </p>
          </>
        ) : (
          <p className="font-semibold">
            Todos los productos tienen costo capturado.
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ActionLink
          href={
            onlyMissingCost
              ? '/admin/productos'
              : '/admin/productos?sin-costo=1'
          }
          variant="secondary"
        >
          {onlyMissingCost
            ? 'Ver todos los productos'
            : `Ver sin costo (${missingCostCount})`}
        </ActionLink>
        {onlyMissingCost ? (
          <span className="text-sm text-cacao">Filtro: sin costo</span>
        ) : null}
      </div>
      <ProductList products={products} />
    </div>
  )
}
