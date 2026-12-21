import { MonthSelector } from '@/components/molecules/month-selector'
import { PageHeader } from '@/components/molecules/page-header'
import { CalendarDayList } from '@/components/organisms/calendar-day-list'
import { CalendarMonthGrid } from '@/components/organisms/calendar-month-grid'
import { CalendarSyncStatusPanel } from '@/components/organisms/calendar-sync-status'
import type { CalendarDay } from '@/domain/orders/calendar-view'
import type { CalendarSyncStatus } from '@/domain/orders/views'
import { addMonths, formatMonthLabel } from '@/lib/order-dates'

type CalendarTemplateProps = {
  busyDays: CalendarDay[]
  month: string
  syncStatus: CalendarSyncStatus
  weeks: CalendarDay[][]
}

/**
 * Composes the orders calendar page.
 *
 * @param props - Calendar data for the selected month.
 * @param props.busyDays - Days with orders, for the small-screen list.
 * @param props.month - Selected month key (YYYY-MM).
 * @param props.syncStatus - Google Calendar sync state.
 * @param props.weeks - Monday-first weeks for the grid.
 */
export function CalendarTemplate({
  busyDays,
  month,
  syncStatus,
  weeks,
}: CalendarTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Pedidos confirmados (destacados) y entregados (atenuados) por su fecha de entrega."
        eyebrow="Ventas"
        title="Calendario"
      />
      <MonthSelector
        basePath="/admin/calendario"
        label={formatMonthLabel(month)}
        navLabel="Mes del calendario"
        nextMonth={addMonths(month, 1)}
        previousMonth={addMonths(month, -1)}
      />
      <CalendarMonthGrid weeks={weeks} />
      <CalendarDayList days={busyDays} />
      <CalendarSyncStatusPanel status={syncStatus} />
    </div>
  )
}
