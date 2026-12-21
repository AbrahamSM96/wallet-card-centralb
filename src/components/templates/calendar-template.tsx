import { MonthSelector } from '@/components/molecules/month-selector'
import { Notice } from '@/components/molecules/notice'
import { PageHeader } from '@/components/molecules/page-header'
import { CalendarDayList } from '@/components/organisms/calendar-day-list'
import { CalendarMonthGrid } from '@/components/organisms/calendar-month-grid'
import { CalendarSyncStatusPanel } from '@/components/organisms/calendar-sync-status'
import type { CalendarDay } from '@/domain/orders/calendar-view'
import type { CalendarSyncStatus } from '@/domain/orders/views'
import {
  addMonths,
  formatDeliveryDate,
  formatMonthLabel,
} from '@/lib/order-dates'
import Link from 'next/link'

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
  const overdue = weeks
    .flat()
    .filter((day) => day.isPast)
    .flatMap((day) =>
      day.orders.filter((order) => order.status === 'confirmed')
    )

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
      {overdue.length > 0 ? (
        <Notice tone="warning">
          <p className="font-semibold">
            {overdue.length === 1
              ? '1 pedido atrasado'
              : `${overdue.length} pedidos atrasados`}
            : sigue confirmado y su fecha de entrega ya pasó. Márcalo como
            entregado o cancélalo.
          </p>
          <ul className="mt-2 space-y-1">
            {overdue.map((order) => (
              <li key={order.id}>
                <Link
                  className="font-semibold underline underline-offset-2 hover:text-cacao focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
                  href={`/admin/pedidos/${order.id}`}
                >
                  {order.orderNumber} · {order.contactName}
                </Link>{' '}
                · {formatDeliveryDate(order.deliveryDate)}
              </li>
            ))}
          </ul>
        </Notice>
      ) : null}
      <CalendarMonthGrid weeks={weeks} />
      <CalendarDayList days={busyDays} />
      <CalendarSyncStatusPanel status={syncStatus} />
    </div>
  )
}
