import { calculateOrderTotals } from '../orders/order'

export const CUSTOM_PRODUCTS_LABEL = 'Personalizados'

export type ReportLine = {
  /** Current catalog cost (recipe or manual); null when unknown. */
  currentProductCostCents: number | null
  /** Current catalog name; null for custom lines or removed products. */
  currentProductName: string | null
  name: string
  productId: string | null
  quantity: number
  unitCostCents: number | null
  unitPriceCents: number
}

export type ReportOrder = {
  /** Delivery calendar date in YYYY-MM-DD form. */
  deliveryDate: string
  discountCents: number
  items: ReportLine[]
  shippingChargedCents: number
  shippingCostCents: number
}

export type OrderReportTotals = {
  /** Null when any line has no known cost. */
  costCents: number | null
  revenueCents: number
}

export type SalesSummary = {
  avgTicketCents: number
  /** Cost of orders with complete cost only. */
  costCents: number
  incompleteCount: number
  incompleteRevenueCents: number
  orderCount: number
  /** Revenue minus cost, over orders with complete cost only. */
  profitCents: number
  /** Revenue of every order, complete or not. */
  revenueCents: number
}

export type MonthlySalesPoint = {
  hasIncomplete: boolean
  month: string
  profitCents: number
  revenueCents: number
}

export type TopProduct = {
  name: string
  productId: string | null
  quantity: number
  revenueCents: number
}

/**
 * Resolves the cost of one line: its own cost, else the current product cost.
 *
 * @param line - Order line with its stored and current costs.
 */
export function effectiveLineCost(
  line: Pick<ReportLine, 'currentProductCostCents' | 'unitCostCents'>
): number | null {
  return line.unitCostCents ?? line.currentProductCostCents ?? null
}

/**
 * Computes revenue and cost of one order for reporting.
 *
 * Revenue is the order total (subtotal + shipping charged - discount); cost is
 * null when any line cost is unknown, never a made-up number.
 *
 * @param order - Order with its lines.
 */
export function orderReportTotals(order: ReportOrder): OrderReportTotals {
  const totals = calculateOrderTotals({
    discountCents: order.discountCents,
    items: order.items.map((item) => ({
      quantity: item.quantity,
      unitCostCents: effectiveLineCost(item),
      unitPriceCents: item.unitPriceCents,
    })),
    payments: [],
    shippingChargedCents: order.shippingChargedCents,
    shippingCostCents: order.shippingCostCents,
  })
  return { costCents: totals.costCents, revenueCents: totals.totalCents }
}

/**
 * Summarizes sales; profit only counts orders with complete cost.
 *
 * @param orders - Orders already filtered to the reporting window.
 */
export function summarizeSales(orders: ReportOrder[]): SalesSummary {
  const summary: SalesSummary = {
    avgTicketCents: 0,
    costCents: 0,
    incompleteCount: 0,
    incompleteRevenueCents: 0,
    orderCount: orders.length,
    profitCents: 0,
    revenueCents: 0,
  }
  for (const order of orders) {
    const totals = orderReportTotals(order)
    summary.revenueCents += totals.revenueCents
    if (totals.costCents === null) {
      summary.incompleteCount += 1
      summary.incompleteRevenueCents += totals.revenueCents
      continue
    }
    summary.costCents += totals.costCents
    summary.profitCents += totals.revenueCents - totals.costCents
  }
  summary.avgTicketCents =
    orders.length === 0 ? 0 : Math.round(summary.revenueCents / orders.length)
  return summary
}

/**
 * Buckets orders into the given months by delivery date.
 *
 * Months without orders yield zeroed points so the series has no gaps.
 *
 * @param orders - Orders to bucket.
 * @param months - Month keys (YYYY-MM) in display order.
 */
export function groupByMonth(
  orders: ReportOrder[],
  months: string[]
): MonthlySalesPoint[] {
  return months.map((month) => {
    const summary = summarizeSales(
      orders.filter((order) => order.deliveryDate.startsWith(`${month}-`))
    )
    return {
      hasIncomplete: summary.incompleteCount > 0,
      month,
      profitCents: summary.profitCents,
      revenueCents: summary.revenueCents,
    }
  })
}

/**
 * Normalizes a custom line name so "Pastel 3 leches" and "pastel  3 leches"
 * land in the same group.
 *
 * @param name - Line name as typed.
 */
function customKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es')
}

/**
 * Ranks products by revenue, then by quantity.
 *
 * Revenue comes first because a custom cake and a single cookie are both
 * "1 pieza". Catalog lines group by product id under the current catalog
 * name; custom lines group by their normalized name, and unnamed ones share
 * the "Personalizados" group.
 *
 * @param orders - Orders already filtered to the reporting window.
 * @param limit - Maximum rows to return.
 */
export function topProducts(orders: ReportOrder[], limit = 5): TopProduct[] {
  const groups = new Map<string, TopProduct>()
  for (const order of orders) {
    for (const line of order.items) {
      const customName = line.name.trim().replace(/\s+/g, ' ')
      const key = line.productId
        ? `product:${line.productId}`
        : `custom:${customKey(line.name)}`
      const existing = groups.get(key)
      const revenueCents = line.quantity * line.unitPriceCents
      if (existing) {
        existing.quantity += line.quantity
        existing.revenueCents += revenueCents
        if (line.currentProductName) existing.name = line.currentProductName
        continue
      }
      groups.set(key, {
        name: line.productId
          ? (line.currentProductName ?? line.name)
          : customName || CUSTOM_PRODUCTS_LABEL,
        productId: line.productId,
        quantity: line.quantity,
        revenueCents,
      })
    }
  }
  return [...groups.values()]
    .sort(
      (a, b) =>
        b.revenueCents - a.revenueCents ||
        b.quantity - a.quantity ||
        a.name.localeCompare(b.name, 'es')
    )
    .slice(0, limit)
}
