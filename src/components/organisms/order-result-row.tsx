import { Badge } from '@/components/atoms/badge'
import { OrderStatusBadge } from '@/components/molecules/order-status-badge'
import {
  ORDER_CHANNEL_LABELS,
  ORDER_FULFILLMENT_LABELS,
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
  return (
    <Link
      className="group grid gap-3 rounded-[20px] border border-cacao/20 bg-white p-4 transition-colors hover:border-caramelo/60 hover:bg-crema/40 focus-visible:z-10 focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none md:grid-cols-[120px_minmax(0,1fr)_150px_220px] md:items-center md:gap-4 md:rounded-none md:border-x-0 md:border-t-0 md:border-b md:border-cacao/10 md:p-4 md:last:border-b-0"
      href={`/admin/pedidos/${row.id}`}
    >
      <div className="min-w-0">
        <p className="font-semibold tabular-nums group-hover:text-chocolate">
          {row.orderNumber}
        </p>
        <p className="mt-0.5 text-sm">
          {formatDeliveryDate(row.deliveryDate)}
          {row.deliveryTime ? ` · ${row.deliveryTime}` : ''}
        </p>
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
        <p className="text-xs text-cacao tabular-nums">
          {row.pendingCents > 0
            ? `Por cobrar ${formatPesos(row.pendingCents)}`
            : row.pendingCents < 0
              ? `Saldo a favor ${formatPesos(-row.pendingCents)}`
              : 'Pagado'}
        </p>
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
