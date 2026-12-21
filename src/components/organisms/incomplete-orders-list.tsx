import type { IncompleteOrder } from '@/domain/reports/sales-report'
import { formatPesos } from '@/lib/money'
import { formatDeliveryDate } from '@/lib/order-dates'
import Link from 'next/link'

type IncompleteOrdersListProps = {
  orders: IncompleteOrder[]
}

/**
 * Lists orders whose cost is unknown so the admin can complete it.
 *
 * @param props - Orders without complete cost.
 * @param props.orders - Incomplete orders of the month.
 */
export function IncompleteOrdersList({
  orders,
}: IncompleteOrdersListProps): React.JSX.Element {
  if (orders.length === 0) {
    return (
      <p className="text-cacao">
        Todos los pedidos de este mes tienen costo completo.
      </p>
    )
  }

  return (
    <ul className="grid gap-2">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            className="flex min-h-14 items-center justify-between gap-3 rounded-[20px] border border-cacao/20 bg-white p-3 transition-colors hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
            href={`/admin/pedidos/${order.id}`}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {order.orderNumber} · {order.contactName}
              </p>
              <p className="text-sm text-cacao">
                {formatDeliveryDate(order.deliveryDate)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-semibold">{formatPesos(order.totalCents)}</p>
              <p className="text-sm text-chocolate underline underline-offset-2">
                Agregar costo <span aria-hidden="true">→</span>
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
