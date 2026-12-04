import { Badge } from '@/components/atoms/badge'
import { OrderStatusBadge } from '@/components/molecules/order-status-badge'
import {
  type Order,
  ORDER_CHANNEL_LABELS,
  ORDER_FULFILLMENT_LABELS,
} from '@/domain/orders/types'
import type { OrderDetailCustomer } from '@/domain/orders/views'
import { formatDeliveryDate, formatMexicoDate } from '@/lib/order-dates'
import Link from 'next/link'

type OrderSummaryCardProps = {
  customer: OrderDetailCustomer | null
  order: Order
}

/**
 * Read-only summary of who the order is for, when and where it goes.
 *
 * @param props - Order and its linked customer.
 * @param props.customer - Linked customer, if any.
 * @param props.order - Order row.
 */
export function OrderSummaryCard({
  customer,
  order,
}: OrderSummaryCardProps): React.JSX.Element {
  const isDelivery = order.fulfillment === 'delivery'
  const rows: Array<{ label: string; value: React.ReactNode }> = [
    {
      label: 'Entrega',
      value: `${formatDeliveryDate(order.deliveryDate)}${order.deliveryTime ? ` · ${order.deliveryTime}` : ''}`,
    },
    { label: 'Tipo', value: ORDER_FULFILLMENT_LABELS[order.fulfillment] },
    ...(isDelivery
      ? [
          {
            label: 'Dirección',
            value:
              [order.address, order.zone].filter(Boolean).join(' · ') || '—',
          },
        ]
      : []),
    {
      label: 'Contacto',
      value: [order.contactName, order.contactPhone]
        .filter(Boolean)
        .join(' · '),
    },
    {
      label: 'Cliente',
      value: customer ? (
        <Link
          className="font-semibold underline decoration-caramelo/60 underline-offset-4 hover:text-chocolate"
          href={`/admin/clientes/${customer.id}`}
        >
          {customer.name}
        </Link>
      ) : (
        'Sin cliente ligado'
      ),
    },
    { label: 'Canal', value: ORDER_CHANNEL_LABELS[order.channel] },
    { label: 'Creado', value: formatMexicoDate(order.createdAt) },
  ]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <OrderStatusBadge status={order.status} />
        <Badge>{ORDER_CHANNEL_LABELS[order.channel]}</Badge>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs font-semibold text-cacao uppercase">
              {row.label}
            </dt>
            <dd className="mt-0.5 break-words">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
