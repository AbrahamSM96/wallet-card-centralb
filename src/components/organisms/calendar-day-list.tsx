import { CalendarDaySection } from '@/components/molecules/calendar-day-section'
import type { CalendarDay } from '@/domain/orders/calendar-view'

type CalendarDayListProps = {
  days: CalendarDay[]
}

/**
 * Lists the days of the month that have orders, for small screens.
 *
 * Today and the coming days come first; past days fold into a disclosure
 * so the owner does not scroll through finished deliveries to find today's.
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
        No hay entregas este mes.
      </p>
    )
  }

  const upcoming = days.filter((day) => !day.isPast)
  const past = days.filter((day) => day.isPast)

  return (
    <div className="space-y-4 md:hidden">
      {upcoming.length > 0 ? (
        <div className="space-y-3">
          <h2 className="text-base font-semibold">Próximas entregas</h2>
          {upcoming.map((day) => (
            <CalendarDaySection day={day} key={day.date} />
          ))}
        </div>
      ) : (
        <p className="rounded-[20px] border border-cacao/20 bg-white p-4 text-sm text-cacao">
          No hay más entregas este mes.
        </p>
      )}
      {past.length > 0 ? (
        <details className="space-y-3" open={upcoming.length === 0}>
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-base font-semibold">
            Días anteriores ({past.length})
          </summary>
          <div className="mt-3 space-y-3">
            {past.map((day) => (
              <CalendarDaySection day={day} key={day.date} />
            ))}
          </div>
        </details>
      ) : null}
    </div>
  )
}
