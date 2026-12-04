import { Badge } from '@/components/atoms/badge'
import { OrderStatusBadge } from '@/components/molecules/order-status-badge'
import type { OrderListRow } from '@/domain/orders/views'
import { formatPesos } from '@/lib/money'
import { formatDeliveryDate } from '@/lib/order-dates'
import Link from 'next/link'

type CustomerOrdersSectionProps = {
  orders: OrderListRow[]
}

/**
 * Recent orders of a customer, each linking to its detail page.
 *
 * @param props - Latest order rows of the customer.
 * @param props.orders - Orders, newest first.
 */
export function CustomerOrdersSection({
  orders,
}: CustomerOrdersSectionProps): React.JSX.Element {
  return (
    <section className="rounded-[24px] border border-cacao/20 bg-white p-5">
      <h2 className="font-semibold">Pedidos</h2>
      {orders.length === 0 ? (
        <p className="mt-4 text-sm text-cacao">Aún no tiene pedidos.</p>
      ) : (
        <ul className="mt-4 divide-y divide-cacao/15">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                className="flex flex-wrap items-center justify-between gap-3 py-3 transition-colors hover:text-chocolate focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
                href={`/admin/pedidos/${order.id}`}
              >
                <span className="min-w-0">
                  <span className="block font-semibold tabular-nums">
                    {order.orderNumber}
                  </span>
                  <span className="block text-xs text-cacao">
                    {formatDeliveryDate(order.deliveryDate)} ·{' '}
                    {order.itemsSummary || 'Sin productos'}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums">
                    {formatPesos(order.totalCents)}
                  </span>
                  <OrderStatusBadge status={order.status} />
                  {order.readyToStamp ? (
                    <Badge tone="amber">Listo para sellar</Badge>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
