import { randomUUID } from 'node:crypto'

import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('order calendar integration', () => {
  const orderIds: string[] = []
  const suffix = randomUUID().slice(0, 8)

  afterAll(async () => {
    if (!process.env.DATABASE_URL) return
    const { db } = await import('./client')
    const { orders } = await import('./schema')
    for (const id of orderIds) {
      await db.delete(orders).where(eq(orders.id, id))
    }
  })

  integrationTest(
    'saving a sync keeps updated_at, so the order stops being pending',
    async () => {
      const { db } = await import('./client')
      const { orders } = await import('./schema')
      const {
        listCalendarOrders,
        listOrderIdsNeedingCalendarSync,
        saveCalendarSync,
      } = await import('./order-calendar')

      const inserted = await db
        .insert(orders)
        .values({
          channel: 'whatsapp',
          contactName: `Calendario ${suffix}`,
          deliveryDate: '2098-05-12',
          deliveryTime: '16:30',
          fulfillment: 'pickup',
          orderNumber: `CAL-${suffix}`,
          status: 'confirmed',
        })
        .returning({ id: orders.id, updatedAt: orders.updatedAt })
      const created = inserted[0]
      if (!created) throw new Error('Order insert returned no row')
      orderIds.push(created.id)

      const pendingBefore = await listOrderIdsNeedingCalendarSync(
        '2098-05-13',
        500
      )
      expect(pendingBefore).toContain(created.id)

      await saveCalendarSync(created.id, {
        calendarSyncedAt: new Date(),
        googleEventId: 'evt-test',
      })

      const rows = await db
        .select({
          googleEventId: orders.googleEventId,
          updatedAt: orders.updatedAt,
        })
        .from(orders)
        .where(eq(orders.id, created.id))
      expect(rows[0]?.googleEventId).toBe('evt-test')
      expect(rows[0]?.updatedAt.getTime()).toBe(created.updatedAt.getTime())

      const pendingAfter = await listOrderIdsNeedingCalendarSync(
        '2098-05-13',
        500
      )
      expect(pendingAfter).not.toContain(created.id)

      const calendar = await listCalendarOrders({
        from: '2098-05-01',
        to: '2098-05-31',
      })
      expect(calendar.some((order) => order.id === created.id)).toBe(true)
    }
  )
})
