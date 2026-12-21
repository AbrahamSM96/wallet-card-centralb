import { CalendarTemplate } from '@/components/templates/calendar-template'
import { buildMonthGrid, listBusyDays } from '@/domain/orders/calendar-view'
import type { CalendarSyncStatus } from '@/domain/orders/views'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  listCalendarOrders,
  listOrderIdsNeedingCalendarSync,
  listOverdueOrders,
  readCalendarStatus,
} from '@/infrastructure/db/order-calendar'
import { orderCalendarSync } from '@/infrastructure/order-calendar-service'
import {
  mexicoCityToday,
  monthGridRange,
  parseMonthParam,
} from '@/lib/order-dates'

type CalendarPageProps = {
  searchParams: Promise<{ mes?: string | string[] }>
}

/**
 * Renders the orders calendar for the month chosen in `?mes=YYYY-MM`.
 *
 * @param props - Page props.
 * @param props.searchParams - Query string, resolved asynchronously.
 */
export default async function CalendarPage({
  searchParams,
}: CalendarPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const { mes } = await searchParams
  const today = mexicoCityToday()
  const month = parseMonthParam(Array.isArray(mes) ? mes[0] : mes, today, {
    allowFuture: true,
  })
  const enabled = orderCalendarSync.enabled

  const [orders, overdue, status, pending] = await Promise.all([
    listCalendarOrders(monthGridRange(month)),
    listOverdueOrders(today),
    readCalendarStatus(),
    enabled ? listOrderIdsNeedingCalendarSync(today, 201) : Promise.resolve([]),
  ])
  const syncStatus: CalendarSyncStatus = {
    enabled,
    lastError: status?.lastError ?? null,
    lastSyncAt: status?.lastSyncAt ?? null,
    lastSyncCount: status?.lastSyncCount ?? 0,
    pendingCount: pending.length,
  }

  return (
    <CalendarTemplate
      busyDays={listBusyDays(month, orders, today)}
      currentMonth={today.slice(0, 7)}
      month={month}
      overdue={overdue}
      syncStatus={syncStatus}
      weeks={buildMonthGrid(month, orders, today)}
    />
  )
}
