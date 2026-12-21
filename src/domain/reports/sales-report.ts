import { isoWeekRange, lastMonthKeys, monthRange } from '../../lib/order-dates'

import {
  groupByMonth,
  type MonthlySalesPoint,
  orderReportTotals,
  type ReportOrder,
  type SalesSummary,
  summarizeSales,
  type TopProduct,
  topProducts,
} from './sales'

export const SERIES_MONTHS = 12

export type ReportSourceOrder = ReportOrder & {
  contactName: string
  id: string
  orderNumber: string
}

export type IncompleteOrder = {
  contactName: string
  deliveryDate: string
  id: string
  orderNumber: string
  totalCents: number
}

export type SalesReport = {
  incompleteOrders: IncompleteOrder[]
  month: string
  monthRange: { from: string; to: string }
  monthSummary: SalesSummary
  monthlySeries: MonthlySalesPoint[]
  topProducts: TopProduct[]
  weekRange: { from: string; to: string }
  weekSummary: SalesSummary
}

/**
 * Returns the full date window the report query must cover.
 *
 * It spans the 12-month series and the current week, which can fall outside
 * the selected month.
 *
 * @param month - Selected month key (YYYY-MM).
 * @param today - Today's date in YYYY-MM-DD form.
 */
export function reportQueryRange(
  month: string,
  today: string
): { from: string; to: string } {
  const weekWindow = isoWeekRange(today)
  const seriesStart = monthRange(
    lastMonthKeys(month, SERIES_MONTHS)[0] ?? month
  )
  const selected = monthRange(month)
  return {
    from:
      seriesStart.from < weekWindow.from ? seriesStart.from : weekWindow.from,
    to: selected.to > weekWindow.to ? selected.to : weekWindow.to,
  }
}

/**
 * Assembles the sales report from already-loaded sale orders.
 *
 * @param orders - Sale orders covering at least the query range.
 * @param month - Selected month key (YYYY-MM).
 * @param today - Today's date in YYYY-MM-DD form.
 */
export function buildSalesReport(
  orders: ReportSourceOrder[],
  month: string,
  today: string
): SalesReport {
  const weekWindow = isoWeekRange(today)
  const monthWindow = monthRange(month)
  /**
   * Keeps orders whose delivery date falls inside a window.
   *
   * @param window - Inclusive date window.
   * @param window.from - First day.
   * @param window.to - Last day.
   */
  const within = (window: { from: string; to: string }): ReportSourceOrder[] =>
    orders.filter(
      (order) =>
        order.deliveryDate >= window.from && order.deliveryDate <= window.to
    )
  const monthOrders = within(monthWindow)
  const incompleteOrders = monthOrders
    .flatMap((order): IncompleteOrder[] => {
      const totals = orderReportTotals(order)
      if (totals.costCents !== null) return []
      return [
        {
          contactName: order.contactName,
          deliveryDate: order.deliveryDate,
          id: order.id,
          orderNumber: order.orderNumber,
          totalCents: totals.revenueCents,
        },
      ]
    })
    .sort(
      (a, b) =>
        a.deliveryDate.localeCompare(b.deliveryDate) ||
        a.orderNumber.localeCompare(b.orderNumber)
    )

  return {
    incompleteOrders,
    month,
    monthRange: monthWindow,
    monthSummary: summarizeSales(monthOrders),
    monthlySeries: groupByMonth(orders, lastMonthKeys(month, SERIES_MONTHS)),
    topProducts: topProducts(monthOrders, 5),
    weekRange: weekWindow,
    weekSummary: summarizeSales(within(weekWindow)),
  }
}
