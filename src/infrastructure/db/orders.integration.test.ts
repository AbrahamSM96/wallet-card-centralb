import { randomUUID } from 'node:crypto'

import { eq, inArray } from 'drizzle-orm'
import { afterAll, describe, expect, it, vi } from 'vitest'

// `after()` only works inside a Next.js request; run wallet sync inline.
vi.mock('@/infrastructure/next-after-scheduler', () => ({
  scheduleAfterResponse: (task: () => Promise<void>): Promise<void> =>
    task().catch(() => undefined),
}))

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('orders integration', () => {
  const orderIds: string[] = []
  const suffix = randomUUID().slice(0, 8)

  afterAll(async () => {
    if (!process.env.DATABASE_URL) return
    const { db } = await import('./client')
    const { cards, customers, orders, products, stamps } =
      await import('./schema')
    const customerRows = await db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.email, `${suffix}@orders.integration.test`))
    const customerIds = customerRows.map((row) => row.id)
    if (orderIds.length > 0) {
      await db.delete(orders).where(inArray(orders.id, orderIds))
    }
    if (customerIds.length > 0) {
      const cardRows = await db
        .select({ id: cards.id })
        .from(cards)
        .where(inArray(cards.customerId, customerIds))
      const cardIds = cardRows.map((row) => row.id)
      if (cardIds.length > 0) {
        await db.delete(stamps).where(inArray(stamps.cardId, cardIds))
        await db.delete(cards).where(inArray(cards.id, cardIds))
      }
      await db.delete(customers).where(inArray(customers.id, customerIds))
    }
    await db.delete(products).where(eq(products.id, `it-${suffix}`))
  })

  integrationTest(
    'creates, lists, delivers and stamps an order end to end',
    async () => {
      const { db } = await import('./client')
      const { cards, customers, products } = await import('./schema')
      const { orderService } = await import('../order-service')
      const { countReadyToStamp, getOrderDetail, listOrders } =
        await import('./orders')

      await db.insert(products).values({
        category: 'brownies',
        costCents: 4000,
        id: `it-${suffix}`,
        name: `Producto ${suffix}`,
        priceCents: 10_000,
        sortOrder: 999,
      })
      const phone = `+52771${Date.now().toString().slice(-7)}`
      const customerRows = await db
        .insert(customers)
        .values({
          birthday: '1990-01-01',
          email: `${suffix}@orders.integration.test`,
          name: `Cliente ${suffix}`,
          phone,
        })
        .returning({ id: customers.id })
      const customer = customerRows[0]
      await db.insert(cards).values({
        customerId: customer.id,
        publicCode: `IT${suffix}`.slice(0, 10),
      })
      const adminRows = await db.query.admins.findMany({ limit: 1 })
      const adminId = adminRows[0]?.id
      if (!adminId) return

      const created = await orderService.createOrder(
        {
          address: null,
          channel: 'whatsapp',
          contactName: null,
          contactPhone: phone,
          customerId: null,
          deliveryDate: '2026-12-24',
          deliveryTime: null,
          discountCents: 500,
          fulfillment: 'pickup',
          initialPayment: {
            amountCents: 2000,
            kind: 'deposit',
            method: 'cash',
            paidAt: null,
          },
          items: [
            {
              attributes: null,
              name: null,
              productId: `it-${suffix}`,
              quantity: 2,
              unitCostCents: null,
              unitPriceCents: null,
            },
          ],
          notes: null,
          shippingChargedCents: 0,
          shippingCostCents: 0,
          sourceText: null,
          status: 'confirmed',
          zone: null,
        },
        adminId
      )
      orderIds.push(created.id)
      expect(created.customerId).toBe(customer.id)

      let detail = await getOrderDetail(created.id)
      expect(detail?.totals).toMatchObject({
        costCents: 8000,
        pendingCents: 17_500,
        totalCents: 19_500,
      })

      await orderService.changeStatus(created.id, 'delivered')
      detail = await getOrderDetail(created.id)
      expect(detail?.readyToStamp).toBe(true)
      const ready = await listOrders({
        channel: null,
        deliveryFrom: null,
        deliveryTo: null,
        query: created.orderNumber,
        readyToStamp: true,
        status: 'pending',
      })
      expect(ready.map((row) => row.id)).toContain(created.id)
      expect(await countReadyToStamp()).toBeGreaterThanOrEqual(1)

      await orderService.stampOrder(created.id, adminId)
      detail = await getOrderDetail(created.id)
      expect(detail?.stampStatus).toBe('stamped')
      expect(detail?.customer?.stampCount).toBe(1)
    }
  )
})
