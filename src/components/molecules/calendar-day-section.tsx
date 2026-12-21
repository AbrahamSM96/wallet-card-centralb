import { CalendarOrderChip } from '@/components/molecules/calendar-order-chip'
import type { CalendarDay } from '@/domain/orders/calendar-view'
import { formatDeliveryDate } from '@/lib/order-dates'
import { cn } from '@/lib/utils'

/**
 * Renders one day of the list with its orders.
 *
 * @param props - The day to render.
 * @param props.day - Day with at least one order.
 */
export function CalendarDaySection({
  day,
}: {
  day: CalendarDay
}): React.JSX.Element {
  return (
    <section
      className={cn(
        'space-y-2 rounded-[20px] border border-cacao/20 bg-white p-3',
        day.isToday && 'border-caramelo ring-2 ring-caramelo'
      )}
    >
      <h3 className="text-sm font-semibold capitalize">
        {formatDeliveryDate(day.date)}
        {day.isToday ? ' · hoy' : ''}
      </h3>
      <div className="space-y-2">
        {day.orders.map((order) => (
          <CalendarOrderChip
            key={order.id}
            layout="full"
            order={order}
            overdue={day.isPast && order.status === 'confirmed'}
          />
        ))}
      </div>
    </section>
  )
}
