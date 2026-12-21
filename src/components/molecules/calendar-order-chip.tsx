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
 * Links one calendar entry to its order: time and customer first, then the
 * order number and products.
 *
 * Confirmed orders stand out; delivered ones are muted; overdue ones carry
 * a text label and the error tone, never color alone.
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
  const headline = `${overdue ? 'Atrasado · ' : ''}${time} · ${order.contactName}`
  const detail = [order.orderNumber, order.itemsSummary]
    .filter(Boolean)
    .join(' · ')
  const compact = layout === 'compact'

  return (
    <Link
      className={cn(
        'block min-h-9 min-w-0 rounded-lg border px-2 py-1 text-xs transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none',
        overdue
          ? 'border-error/50 bg-error-suave text-error hover:border-error'
          : confirmed
            ? 'border-caramelo/60 bg-caramelo/20 text-chocolate hover:bg-caramelo/30'
            : 'border-cacao/15 bg-white text-cacao hover:bg-crema',
        !compact && 'px-3 py-2 text-sm'
      )}
      href={`/admin/pedidos/${order.id}`}
      title={compact ? `${headline}\n${detail}` : undefined}
    >
      <span
        className={cn(
          'block',
          confirmed && 'font-semibold',
          compact && 'truncate'
        )}
      >
        {headline}
      </span>
      <span
        className={cn(
          'block text-xs font-normal',
          overdue ? 'text-error' : 'text-cacao',
          compact ? 'truncate' : 'mt-0.5'
        )}
      >
        {detail}
      </span>
    </Link>
  )
}
