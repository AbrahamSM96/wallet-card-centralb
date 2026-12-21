import { CalendarOrderChip } from '@/components/molecules/calendar-order-chip'
import type { CalendarDay } from '@/domain/orders/calendar-view'
import { cn } from '@/lib/utils'

type CalendarMonthGridProps = {
  weeks: CalendarDay[][]
}

const WEEKDAYS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom']

/**
 * Renders the Monday-first month grid; hidden on small screens, where the
 * day list takes over.
 *
 * @param props - Weeks with orders per day.
 * @param props.weeks - Monday-first weeks of the month.
 */
export function CalendarMonthGrid({
  weeks,
}: CalendarMonthGridProps): React.JSX.Element {
  return (
    <div className="hidden overflow-hidden rounded-[20px] border border-cacao/20 bg-white md:block">
      <div className="grid grid-cols-7 border-b border-cacao/20 bg-crema text-xs font-semibold text-cacao">
        {WEEKDAYS.map((weekday) => (
          <p className="px-2 py-2 text-center uppercase" key={weekday}>
            {weekday}
          </p>
        ))}
      </div>
      {weeks.map((week) => (
        <div
          className="grid grid-cols-7 border-b border-cacao/10 last:border-b-0"
          key={week[0]?.date}
        >
          {week.map((day) => (
            <div
              className={cn(
                'min-h-28 min-w-0 space-y-1 border-r border-cacao/10 p-1.5 last:border-r-0',
                !day.inMonth && 'bg-crema/50',
                day.isToday && 'bg-caramelo/10 ring-2 ring-caramelo ring-inset'
              )}
              key={day.date}
            >
              <p
                className={cn(
                  'text-xs font-semibold',
                  day.inMonth
                    ? 'text-chocolate'
                    : 'font-normal text-numero-pendiente',
                  day.isToday && 'text-chocolate'
                )}
              >
                {day.dayOfMonth}
                {day.isToday ? <span className="ml-1">· hoy</span> : null}
              </p>
              {day.orders.map((order) => (
                <CalendarOrderChip
                  key={order.id}
                  layout="compact"
                  order={order}
                  overdue={day.isPast && order.status === 'confirmed'}
                />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
