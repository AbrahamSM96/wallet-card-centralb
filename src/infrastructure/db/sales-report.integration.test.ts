import { randomUUID } from 'node:crypto'

import { eq, inArray } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('sales report integration', () => {
  const orderIds: string[] = []
  const suffix = randomUUID().slice(0, 8)

  afterAll(async () => {
    if (!process.env.DATABASE_URL) return
    const { db } = await import('./client')
    const { orders, products } = await import('./schema')
    if (orderIds.length > 0) {
      await db.delete(orders).where(inArray(orders.id, orderIds))
    }
    await db.delete(products).where(eq(products.id, `sr-${suffix}`))
  })

  integrationTest(
    'counts only confirmed and delivered orders and falls back to product cost',
    async () => {
      const { db } = await import('./client')
      const { orderItems, orders, products } = await import('./schema')
      const { getSalesReport } = await import('./sales-report')

      await db.insert(products).values({
        category: 'brownies',
        costCents: 4000,
        id: `sr-${suffix}`,
        name: `Reporte ${suffix}`,
        priceCents: 10_000,
        sortOrder: 999,
      })
      const statuses = ['confirmed', 'delivered', 'quote', 'cancelled'] as const
      // A far-future month keeps real data out of the assertions.
      const inserted = await db
        .insert(orders)
        .values(
          statuses.map((status, index) => ({
            channel: 'whatsapp' as const,
            contactName: `Cliente ${status}`,
            deliveryDate: '2098-05-12',
            fulfillment: 'pickup' as const,
            orderNumber: `SR-${suffix}-${index}`,
            status,
          }))
        )
        .returning({ id: orders.id })
      orderIds.push(...inserted.map((row) => row.id))
      await db.insert(orderItems).values(
        inserted.map((row, index) => ({
          name: 'Brownie',
          orderId: row.id,
          position: 0,
          productId: `sr-${suffix}`,
          quantity: 2,
          // Only the delivered order stores its own cost.
          unitCostCents: index === 1 ? 3000 : null,
          unitPriceCents: 10_000,
        }))
      )

      const report = await getSalesReport({
        month: '2098-05',
        today: '2098-05-13',
      })

      expect(report.monthSummary.orderCount).toBe(2)
      expect(report.monthSummary.revenueCents).toBe(40_000)
      // Confirmed falls back to 4000 (8000 cost); delivered keeps 3000 (6000).
      expect(report.monthSummary.costCents).toBe(14_000)
      expect(report.monthSummary.profitCents).toBe(26_000)
      expect(report.monthSummary.incompleteCount).toBe(0)
      expect(report.weekSummary.orderCount).toBe(2)
      expect(report.topProducts[0]).toMatchObject({
        name: `Reporte ${suffix}`,
        quantity: 4,
      })
    }
  )
})
