import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import { marginPercent, type Product } from '@/domain/catalog/product'
import { formatPesos } from '@/lib/money'

type ProductCardProps = {
  product: Product
}

/**
 * Renders one product with price, cost, margin, and status.
 *
 * @param props - Product record.
 * @param props.product - Product to display.
 */
export function ProductCard({ product }: ProductCardProps): React.JSX.Element {
  const margin = marginPercent(product.priceCents, product.costCents)

  return (
    <article className="rounded-[20px] border border-cacao/20 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl text-xl"
            style={{
              background: `linear-gradient(135deg, ${product.fromColor ?? '#3d1f0d'}, ${product.toColor ?? '#6b3a22'})`,
            }}
          >
            {product.emoji ?? '🍫'}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold">{product.name}</h3>
              {product.featured ? <Badge tone="amber">Destacado</Badge> : null}
              <Badge tone={product.active ? 'green' : 'red'}>
                {product.active ? 'Activo' : 'Inactivo'}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-cacao">ID: {product.id}</p>
          </div>
        </div>
        <ActionLink href={`/admin/productos/${product.id}`} variant="secondary">
          Editar
        </ActionLink>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-cacao/10 pt-4 text-sm">
        <div>
          <dt className="text-cacao">Precio</dt>
          <dd className="mt-1 font-semibold">
            {formatPesos(product.priceCents)}
          </dd>
        </div>
        <div>
          <dt className="text-cacao">Costo</dt>
          <dd className="mt-1 font-semibold">
            {product.costCents === null
              ? 'Sin costo'
              : formatPesos(product.costCents)}
          </dd>
        </div>
        <div>
          <dt className="text-cacao">Margen</dt>
          <dd className="mt-1 font-semibold">
            {margin === null ? '—' : `${margin}%`}
          </dd>
        </div>
      </dl>
    </article>
  )
}
