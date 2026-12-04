import type { OrderItem, OrderItemAttributes } from '@/domain/orders/types'
import { formatPesos } from '@/lib/money'

type OrderLinesTableProps = {
  items: OrderItem[]
}

const ATTRIBUTE_LABELS: Record<keyof OrderItemAttributes, string> = {
  filling: 'Relleno',
  flavor: 'Sabor',
  notes: 'Notas',
  servings: 'Porciones',
  theme: 'Tema',
}

/**
 * Lists the lines of an order with quantities, prices, costs, and the
 * details of custom items.
 *
 * @param props - Saved order lines.
 * @param props.items - Order lines in display order.
 */
export function OrderLinesTable({
  items,
}: OrderLinesTableProps): React.JSX.Element {
  if (items.length === 0) {
    return <p className="text-sm text-cacao">Este pedido no tiene productos.</p>
  }

  return (
    <ul className="divide-y divide-cacao/15">
      {items.map((item) => {
        const attributes = item.attributes ?? {}
        const details = (
          Object.keys(ATTRIBUTE_LABELS) as Array<keyof OrderItemAttributes>
        )
          .filter(
            (key) => attributes[key] !== undefined && attributes[key] !== ''
          )
          .map((key) => ({
            label: ATTRIBUTE_LABELS[key],
            value: String(attributes[key]),
          }))
        return (
          <li className="space-y-2 py-3 first:pt-0 last:pb-0" key={item.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold break-words">
                  {item.quantity}× {item.name}
                </p>
                <p className="text-xs text-cacao">
                  {item.productId
                    ? `Catálogo · ${item.productId}`
                    : 'Personalizado'}
                </p>
              </div>
              <div className="text-right text-sm tabular-nums">
                <p className="font-semibold">
                  {formatPesos(item.quantity * item.unitPriceCents)}
                </p>
                <p className="text-xs text-cacao">
                  {formatPesos(item.unitPriceCents)} c/u · costo{' '}
                  {item.unitCostCents === null
                    ? 'sin costo'
                    : formatPesos(item.quantity * item.unitCostCents)}
                </p>
              </div>
            </div>
            {details.length > 0 ? (
              <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
                {details.map((detail) => (
                  <div className="flex gap-2" key={detail.label}>
                    <dt className="text-cacao">{detail.label}:</dt>
                    <dd className="min-w-0 break-words">{detail.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
