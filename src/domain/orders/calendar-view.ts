import { addIsoDays, monthGridRange, monthRange } from '@/lib/order-dates'

import type { CalendarOrder } from './views'

export type CalendarDay = {
  date: string
  /** Day number to print, 1 to 31. */
  dayOfMonth: number
  /** False for the leading and trailing days of neighbouring months. */
  inMonth: boolean
  /** Before today: confirmed orders on such a day are overdue. */
  isPast: boolean
  isToday: boolean
  orders: CalendarOrder[]
}

/**
 * Sorts a day's orders: all-day first, then by time, then by number.
 *
 * @param orders - Orders of one day.
 */
export function sortDayOrders(orders: CalendarOrder[]): CalendarOrder[] {
  return orders.toSorted((left, right) => {
    const leftTime = left.deliveryTime ?? ''
    const rightTime = right.deliveryTime ?? ''
    if (leftTime !== rightTime) return leftTime < rightTime ? -1 : 1
    return left.orderNumber.localeCompare(right.orderNumber)
  })
}

/**
 * Builds the Monday-first weeks of a month with each day's orders.
 *
 * @param month - Month key in YYYY-MM form.
 * @param orders - Orders inside the grid range.
 * @param today - Today's date in YYYY-MM-DD form.
 */
export function buildMonthGrid(
  month: string,
  orders: CalendarOrder[],
  today: string
): CalendarDay[][] {
  const range = monthGridRange(month)
  const byDate = new Map<string, CalendarOrder[]>()
  for (const order of orders) {
    byDate.set(order.deliveryDate, [
      ...(byDate.get(order.deliveryDate) ?? []),
      order,
    ])
  }

  const weeks: CalendarDay[][] = []
  for (
    let start = range.from;
    start <= range.to;
    start = addIsoDays(start, 7)
  ) {
    weeks.push(
      Array.from({ length: 7 }, (_, offset): CalendarDay => {
        const date = addIsoDays(start, offset)
        return {
          date,
          dayOfMonth: Number(date.slice(8, 10)),
          inMonth: date.startsWith(month),
          isPast: date < today,
          isToday: date === today,
          orders: sortDayOrders(byDate.get(date) ?? []),
        }
      })
    )
  }
  return weeks
}

/**
 * Lists only the days of the month that have orders, in date order.
 *
 * @param month - Month key in YYYY-MM form.
 * @param orders - Orders inside the grid range.
 * @param today - Today's date in YYYY-MM-DD form.
 */
export function listBusyDays(
  month: string,
  orders: CalendarOrder[],
  today: string
): CalendarDay[] {
  const range = monthRange(month)
  return buildMonthGrid(month, orders, today)
    .flat()
    .filter(
      (day) =>
        day.date >= range.from && day.date <= range.to && day.orders.length > 0
    )
}
