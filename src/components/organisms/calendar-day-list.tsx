import { CalendarOrderChip } from '@/components/molecules/calendar-order-chip'
import type { CalendarDay } from '@/domain/orders/calendar-view'
import { formatDeliveryDate } from '@/lib/order-dates'
import { cn } from '@/lib/utils'

type CalendarDayListProps = {
  days: CalendarDay[]
}

/**
 * Lists the days of the month that have orders, for small screens.
 *
 * @param props - Days with at least one order.
 * @param props.days - Busy days in date order.
 */
export function CalendarDayList({
  days,
}: CalendarDayListProps): React.JSX.Element {
  if (days.length === 0) {
    return (
      <p className="rounded-[20px] border border-cacao/20 bg-white p-4 text-sm text-cacao md:hidden">
        No hay pedidos confirmados este mes.
      </p>
    )
  }
  return (
    <div className="space-y-4 md:hidden">
      {days.map((day) => (
        <section
          className={cn(
            'space-y-2 rounded-[20px] border border-cacao/20 bg-white p-3',
            day.isToday && 'border-caramelo ring-2 ring-caramelo'
          )}
          key={day.date}
        >
          <h2 className="text-sm font-semibold capitalize">
            {formatDeliveryDate(day.date)}
            {day.isToday ? ' · hoy' : ''}
          </h2>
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
      ))}
    </div>
  )
}
