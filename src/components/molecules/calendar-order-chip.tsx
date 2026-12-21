import type { CalendarOrder } from '@/domain/orders/views'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type CalendarOrderChipProps = {
  /** Compact chips sit in the month grid; full ones also show the products. */
  layout: 'compact' | 'full'
  order: CalendarOrder
  /** Confirmed but its delivery date already passed. */
  overdue?: boolean
}

/**
 * Links one calendar entry to its order: time, number and customer.
 *
 * Confirmed orders stand out; delivered ones are muted; overdue ones carry
 * a text label and a warning border, never color alone.
 *
 * @param props - Order and layout.
 * @param props.layout - Compact (grid) or full (list).
 * @param props.order - Order shown on the calendar.
 * @param props.overdue - Whether the confirmed order is past its date.
 */
export function CalendarOrderChip({
  layout,
  order,
  overdue = false,
}: CalendarOrderChipProps): React.JSX.Element {
  const confirmed = order.status === 'confirmed'
  const time = order.deliveryTime ?? 'Todo el día'
  return (
    <Link
      className={cn(
        'block min-w-0 rounded-lg border px-2 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none',
        overdue
          ? 'border-2 border-error bg-error-suave font-semibold text-error hover:bg-error-suave/70'
          : confirmed
            ? 'border-caramelo/60 bg-caramelo/20 font-semibold text-chocolate hover:bg-caramelo/30'
            : 'border-cacao/15 bg-white text-cacao hover:bg-crema',
        layout === 'full' && 'px-3 py-2 text-sm'
      )}
      href={`/admin/pedidos/${order.id}`}
      title={order.itemsSummary || undefined}
    >
      <span className={layout === 'compact' ? 'block truncate' : 'block'}>
        {overdue ? 'Atrasado · ' : ''}
        {time} · {order.orderNumber} · {order.contactName}
      </span>
      {layout === 'full' && order.itemsSummary ? (
        <span className="mt-0.5 block text-xs font-normal text-cacao">
          {order.itemsSummary}
        </span>
      ) : null}
    </Link>
  )
}
