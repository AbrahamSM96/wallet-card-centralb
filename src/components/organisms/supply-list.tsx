import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import {
  type Supply,
  SUPPLY_KINDS,
  type SupplyKind,
} from '@/domain/costing/types'
import { formatPesos, formatPesosPrecise } from '@/lib/money'

export type SupplyListItem = {
  supply: Supply
  unitCostCents: number
  usageCount: number
}

type SupplyListProps = {
  items: SupplyListItem[]
}

const KIND_LABELS: Record<SupplyKind, string> = {
  decoration: 'Decoración',
  ingredient: 'Ingredientes',
  other: 'Otros',
  packaging: 'Empaques',
}

const PRESENTATION_LABELS = {
  g: 'g',
  kg: 'kg',
  l: 'l',
  ml: 'ml',
  pc: 'pzas',
} as const

/**
 * Renders supplies grouped by kind with purchase and base-unit costs.
 *
 * @param props - Supplies with current unit cost and usage count.
 * @param props.items - Prepared supply cards.
 */
export function SupplyList({ items }: SupplyListProps): React.JSX.Element {
  if (items.length === 0) {
    return (
      <p className="rounded-[20px] border border-dashed border-cacao/30 p-8 text-center text-cacao">
        Todavía no hay insumos capturados.
      </p>
    )
  }

  return (
    <div className="space-y-8">
      {SUPPLY_KINDS.map((kind) => {
        const kindItems = items.filter((item) => item.supply.kind === kind)
        if (kindItems.length === 0) return null

        return (
          <section className="space-y-3" key={kind}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{KIND_LABELS[kind]}</h2>
              <span className="text-sm text-cacao">
                {kindItems.length}{' '}
                {kindItems.length === 1 ? 'insumo' : 'insumos'}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {kindItems.map(({ supply, unitCostCents, usageCount }) => (
                <article
                  className="rounded-[20px] border border-cacao/20 bg-white p-4"
                  key={supply.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{supply.name}</h3>
                        <Badge tone={supply.active ? 'green' : 'red'}>
                          {supply.active ? 'Activo' : 'Inactivo'}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-cacao">
                        {supply.purchaseQuantity}{' '}
                        {PRESENTATION_LABELS[supply.purchaseUnit]} por{' '}
                        {formatPesos(supply.purchasePriceCents)}
                      </p>
                    </div>
                    <ActionLink
                      href={`/admin/insumos/${supply.id}`}
                      variant="secondary"
                    >
                      Editar
                    </ActionLink>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-cacao/10 pt-4 text-sm">
                    <div>
                      <dt className="text-cacao">
                        Costo por {supply.baseUnit}
                      </dt>
                      <dd className="mt-1 font-semibold">
                        {formatPesosPrecise(unitCostCents)} / {supply.baseUnit}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-cacao">Usado en</dt>
                      <dd className="mt-1 font-semibold">
                        {usageCount}{' '}
                        {usageCount === 1
                          ? 'preparación o receta'
                          : 'preparaciones o recetas'}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
