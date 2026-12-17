import { Badge } from '@/components/atoms/badge'
import { OrderStatusBadge } from '@/components/molecules/order-status-badge'
import {
  ORDER_CHANNEL_LABELS,
  ORDER_FULFILLMENT_LABELS,
  ORDER_STATUS_LABELS,
} from '@/domain/orders/types'
import type { OrderListRow } from '@/domain/orders/views'
import { formatPesos } from '@/lib/money'
import { formatDeliveryDate } from '@/lib/order-dates'
import Link from 'next/link'

type OrderResultRowProps = {
  row: OrderListRow
}

/**
 * Renders one order as a card on mobile and a table row on desktop.
 *
 * @param props - Order list row.
 * @param props.row - Order summary to display.
 */
export function OrderResultRow({
  row,
}: OrderResultRowProps): React.JSX.Element {
  const deliveryLabel = `${formatDeliveryDate(row.deliveryDate)}${row.deliveryTime ? ` · ${row.deliveryTime}` : ''}`
  const balanceLabel =
    row.pendingCents > 0
      ? `Por cobrar ${formatPesos(row.pendingCents)}`
      : row.pendingCents < 0
        ? `Saldo a favor ${formatPesos(-row.pendingCents)}`
        : 'Pagado'
  // The whole row is one link; a short name keeps screen readers from
  // announcing every cell on each focus.
  const accessibleName = [
    `Pedido ${row.orderNumber}`,
    row.contactName,
    `entrega ${deliveryLabel}`,
    formatPesos(row.totalCents),
    balanceLabel,
    ORDER_STATUS_LABELS[row.status],
    row.readyToStamp ? 'listo para sellar' : null,
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <Link
      aria-label={accessibleName}
      className="group grid gap-3 rounded-[20px] border border-cacao/20 bg-white p-4 transition-colors hover:border-caramelo/60 hover:bg-crema/40 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none md:grid-cols-[120px_minmax(0,1fr)_150px_220px] md:items-center md:gap-4 md:rounded-none md:border-x-0 md:border-t-0 md:border-b md:border-cacao/10 md:p-4 md:last:border-b-0 md:focus-visible:ring-inset"
      href={`/admin/pedidos/${row.id}`}
    >
      <div className="min-w-0">
        <p className="font-semibold tabular-nums underline-offset-4 group-hover:underline">
          {row.orderNumber}
        </p>
        <p className="mt-0.5 text-sm">{deliveryLabel}</p>
        <p className="text-xs text-cacao">
          {ORDER_FULFILLMENT_LABELS[row.fulfillment]}
        </p>
      </div>

      <div className="min-w-0">
        <p className="truncate font-semibold">{row.contactName}</p>
        {row.contactPhone ? (
          <p className="truncate text-xs text-cacao">{row.contactPhone}</p>
        ) : null}
        <p className="mt-1 line-clamp-2 text-xs text-cacao">
          {row.itemsSummary || 'Sin productos'}
        </p>
      </div>

      <div className="min-w-0">
        <p className="font-semibold tabular-nums">
          {formatPesos(row.totalCents)}
        </p>
        <p className="text-xs text-cacao tabular-nums">{balanceLabel}</p>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        <OrderStatusBadge status={row.status} />
        <Badge>{ORDER_CHANNEL_LABELS[row.channel]}</Badge>
        {row.readyToStamp ? (
          <Badge tone="amber">Listo para sellar</Badge>
        ) : null}
      </div>
    </Link>
  )
}
