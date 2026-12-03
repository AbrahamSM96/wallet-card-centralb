import { ActionLink } from '@/components/atoms/action-link'
import { PageHeader } from '@/components/molecules/page-header'
import { ProductCatalog } from '@/components/organisms/product-catalog'
import type {
  ProductFilterEntry,
  ProductFilters,
} from '@/domain/catalog/product-filters'
import { Suspense } from 'react'

type ProductListTemplateProps = {
  entries: ProductFilterEntry[]
  initialFilters: ProductFilters
}

/**
 * Composes the product page heading and the client-side catalog toolbar.
 *
 * @param props - Catalog entries and initial filters.
 * @param props.entries - Products with their calculated costs.
 * @param props.initialFilters - Validated filters from the URL.
 */
export function ProductListTemplate({
  entries,
  initialFilters,
}: ProductListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink href="/admin/productos/nuevo">Nuevo producto</ActionLink>
        }
        description={`${entries.length} productos en el catálogo. Busca, filtra y edita precios, costos, recetas y visibilidad.`}
        eyebrow="Catálogo"
        title="Productos"
      />
      <Suspense
        fallback={
          <div className="rounded-[24px] border border-cacao/15 bg-white p-6 text-sm text-cacao">
            Cargando filtros…
          </div>
        }
      >
        <ProductCatalog entries={entries} initialFilters={initialFilters} />
      </Suspense>
    </div>
  )
}
