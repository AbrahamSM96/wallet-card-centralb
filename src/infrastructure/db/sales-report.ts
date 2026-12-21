import { and, asc, between, eq, inArray } from 'drizzle-orm'

import {
  buildSalesReport,
  reportQueryRange,
  type ReportSourceOrder,
  type SalesReport,
} from '../../domain/reports/sales-report'

import { db } from './client'
import { drizzleProductSnapshotProvider } from './order-product-snapshots'
import { orderItems, orders } from './schema'

/** Order statuses that count as a sale. */
const SALE_STATUSES = ['confirmed', 'delivered'] as const

type SaleRow = {
  contactName: string
  deliveryDate: string
  discountCents: number
  id: string
  item: {
    name: string
    productId: string | null
    quantity: number
    unitCostCents: number | null
    unitPriceCents: number
  } | null
  orderNumber: string
  shippingChargedCents: number
  shippingCostCents: number
}

/**
 * Loads the sales report for a month plus the current week.
 *
 * Runs one joined orders+items query over the whole window (it uses the
 * `(status, delivery_date)` index) and one snapshot lookup for the catalog
 * products involved, so lines without a stored cost fall back to the current
 * resolved product cost (recipe or manual).
 *
 * @param input - Selected month and today's date.
 * @param input.month - Month key in YYYY-MM form.
 * @param input.today - Today's date in YYYY-MM-DD form.
 */
export async function getSalesReport(input: {
  month: string
  today: string
}): Promise<SalesReport> {
  const range = reportQueryRange(input.month, input.today)
  const rows: SaleRow[] = await db
    .select({
      contactName: orders.contactName,
      deliveryDate: orders.deliveryDate,
      discountCents: orders.discountCents,
      id: orders.id,
      item: {
        name: orderItems.name,
        productId: orderItems.productId,
        quantity: orderItems.quantity,
        unitCostCents: orderItems.unitCostCents,
        unitPriceCents: orderItems.unitPriceCents,
      },
      orderNumber: orders.orderNumber,
      shippingChargedCents: orders.shippingChargedCents,
      shippingCostCents: orders.shippingCostCents,
    })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(
      and(
        inArray(orders.status, [...SALE_STATUSES]),
        between(orders.deliveryDate, range.from, range.to)
      )
    )
    .orderBy(
      asc(orders.deliveryDate),
      asc(orders.orderNumber),
      asc(orderItems.position)
    )

  const productIds = [
    ...new Set(
      rows.flatMap((row) => (row.item?.productId ? [row.item.productId] : []))
    ),
  ]
  const snapshots =
    await drizzleProductSnapshotProvider.getSnapshots(productIds)

  const byId = new Map<string, ReportSourceOrder>()
  for (const row of rows) {
    let order = byId.get(row.id)
    if (!order) {
      order = {
        contactName: row.contactName,
        deliveryDate: row.deliveryDate,
        discountCents: row.discountCents,
        id: row.id,
        items: [],
        orderNumber: row.orderNumber,
        shippingChargedCents: row.shippingChargedCents,
        shippingCostCents: row.shippingCostCents,
      }
      byId.set(row.id, order)
    }
    if (!row.item) continue
    const snapshot = row.item.productId
      ? snapshots.get(row.item.productId)
      : undefined
    order.items.push({
      currentProductCostCents: snapshot?.costCents ?? null,
      currentProductName: snapshot?.name ?? null,
      name: row.item.name,
      productId: row.item.productId,
      quantity: row.item.quantity,
      unitCostCents: row.item.unitCostCents,
      unitPriceCents: row.item.unitPriceCents,
    })
  }

  return buildSalesReport([...byId.values()], input.month, input.today)
}
