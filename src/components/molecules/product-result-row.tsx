import { Badge } from '@/components/atoms/badge'
import type { ProductFilterEntry } from '@/domain/catalog/product-filters'
import { formatPesos } from '@/lib/money'
import Link from 'next/link'

type ProductResultRowProps = {
  entry: ProductFilterEntry
}

const COST_SOURCE_LABELS = {
  manual: 'manual',
  recipe: 'receta',
} as const

/**
 * Renders one product as a compact card on mobile and a table row on desktop.
 *
 * @param props - Product and its calculated cost.
 * @param props.entry - Catalog entry to display.
 */
export function ProductResultRow({
  entry,
}: ProductResultRowProps): React.JSX.Element {
  const { cost, product } = entry

  return (
    <Link
      className="group grid gap-3 rounded-[20px] border border-cacao/20 bg-white p-4 transition-colors hover:border-caramelo/60 hover:bg-crema/40 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none md:grid-cols-[minmax(0,1fr)_90px_150px_110px_140px] md:items-center md:gap-4 md:rounded-none md:border-x-0 md:border-t-0 md:border-b md:border-cacao/10 md:p-4 md:last:border-b-0"
      href={`/admin/productos/${product.id}`}
    >
      <div className="flex min-w-0 items-start gap-3 md:items-center">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl text-xl"
          style={{
            background: `linear-gradient(135deg, ${product.fromColor ?? '#3d1f0d'}, ${product.toColor ?? '#6b3a22'})`,
          }}
        >
          {product.emoji ?? '🍫'}
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold group-hover:text-chocolate">
            {product.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-cacao">ID: {product.id}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 md:hidden">
        <Badge tone={product.active ? 'green' : 'red'}>
          {product.active ? 'Activo' : 'Inactivo'}
        </Badge>
        {product.featured ? <Badge tone="amber">Destacado</Badge> : null}
      </div>

      <div className="grid grid-cols-3 gap-2 md:contents">
        <div className="min-w-0">
          <p className="text-xs text-cacao md:hidden">Precio</p>
          <p className="font-semibold tabular-nums">
            {formatPesos(product.priceCents)}
          </p>
        </div>
        <div className="min-w-0">
          <p className="text-xs text-cacao md:hidden">Costo</p>
          <p className="font-semibold tabular-nums">
            {cost.costCents === null
              ? 'Sin costo'
              : formatPesos(cost.costCents)}
          </p>
          {cost.costSource === 'missing' ? null : (
            <p className="text-xs text-cacao">
              {COST_SOURCE_LABELS[cost.costSource]}
            </p>
          )}
          {cost.incomplete ? (
            <span className="mt-1 block">
              <Badge tone="red">Receta incompleta</Badge>
            </span>
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="text-xs text-cacao md:hidden">Margen</p>
          <p className="font-semibold tabular-nums">
            {cost.margin === null ? '—' : `${cost.margin}%`}
          </p>
          {cost.lowMargin ? (
            <span className="mt-1 block">
              <Badge tone="red">Margen bajo</Badge>
            </span>
          ) : null}
        </div>
      </div>

      <div className="hidden flex-wrap items-center gap-1 md:flex">
        <Badge tone={product.active ? 'green' : 'red'}>
          {product.active ? 'Activo' : 'Inactivo'}
        </Badge>
        {product.featured ? <Badge tone="amber">Destacado</Badge> : null}
      </div>
    </Link>
  )
}
