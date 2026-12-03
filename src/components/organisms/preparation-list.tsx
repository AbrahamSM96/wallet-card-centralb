import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import type { Preparation, PreparationCost } from '@/domain/costing/types'
import { formatPesosPrecise } from '@/lib/money'

export type PreparationListItem = {
  cost: PreparationCost
  preparation: Preparation
  usageCount: number
}

type PreparationListProps = {
  items: PreparationListItem[]
}

/**
 * Renders preparations with their total and yield-unit costs.
 *
 * @param props - Prepared preparation cards.
 * @param props.items - Preparations with calculated costs.
 */
export function PreparationList({
  items,
}: PreparationListProps): React.JSX.Element {
  if (items.length === 0) {
    return (
      <p className="rounded-[20px] border border-dashed border-cacao/30 p-8 text-center text-cacao">
        Todavía no hay preparaciones capturadas.
      </p>
    )
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map(({ cost, preparation, usageCount }) => (
        <article
          className="rounded-[20px] border border-cacao/20 bg-white p-4"
          key={preparation.id}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{preparation.name}</h2>
                <Badge tone={preparation.active ? 'green' : 'red'}>
                  {preparation.active ? 'Activa' : 'Inactiva'}
                </Badge>
                {cost.lines.length === 0 ? (
                  <Badge tone="red">Sin insumos</Badge>
                ) : cost.incomplete ? (
                  <Badge tone="red">Costo incompleto</Badge>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-cacao">
                Rinde {preparation.yieldQuantity} {preparation.yieldLabel} ·
                merma {preparation.wastePercent}%
              </p>
            </div>
            <ActionLink
              href={`/admin/preparaciones/${preparation.id}`}
              variant="secondary"
            >
              Editar
            </ActionLink>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-cacao/10 pt-4 text-sm">
            <div>
              <dt className="text-cacao">Costo total</dt>
              <dd className="mt-1 font-semibold">
                {formatPesosPrecise(cost.totalCostCents)}
              </dd>
            </div>
            <div>
              <dt className="text-cacao">Por {preparation.yieldLabel}</dt>
              <dd className="mt-1 font-semibold">
                {formatPesosPrecise(cost.unitCostCents)}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-cacao">Usada en</dt>
              <dd className="mt-1 font-semibold">
                {usageCount} {usageCount === 1 ? 'producto' : 'productos'}
              </dd>
            </div>
          </dl>
        </article>
      ))}
    </div>
  )
}
