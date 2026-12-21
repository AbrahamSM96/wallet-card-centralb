import type {
  CalendarEvent,
  OrderCalendarClient,
} from '@/domain/orders/calendar-sync'
import type { OrderWithRelations } from '@/domain/orders/types'
import { describe, expect, it } from 'vitest'

import {
  type OrderCalendarStore,
  OrderCalendarSync,
} from './order-calendar-sync'

const NOW = new Date('2026-12-21T18:00:00Z')

/**
 * Builds an order with sensible defaults.
 *
 * @param overrides - Fields to change.
 */
function order(
  overrides: Partial<OrderWithRelations> = {}
): OrderWithRelations {
  return {
    address: null,
    calendarSyncedAt: null,
    cancelledAt: null,
    channel: 'whatsapp',
    confirmedAt: null,
    contactName: 'Ana',
    contactPhone: null,
    createdAt: NOW,
    createdByAdminId: null,
    customerId: null,
    deliveredAt: null,
    deliveryDate: '2026-12-24',
    deliveryTime: '16:30',
    discountCents: 0,
    fulfillment: 'pickup',
    googleEventId: null,
    id: 'order-1',
    items: [],
    notes: null,
    orderNumber: 'P-000142',
    payments: [],
    shippingChargedCents: 0,
    shippingCostCents: 0,
    sourceText: null,
    stampedAt: null,
    status: 'confirmed',
    updatedAt: NOW,
    zone: null,
    ...overrides,
  }
}

type Harness = {
  calls: string[]
  saved: Array<{ calendarSyncedAt: Date; googleEventId: string | null }>
  service: OrderCalendarSync
  statuses: Array<Record<string, unknown>>
}

/**
 * Wires the sync to an in-memory store and a recording fake client.
 *
 * @param orders - Orders in the fake store.
 * @param options - Fake behaviour switches.
 * @param options.enabled - False builds the service without a client.
 * @param options.failCreate - Makes `create` reject.
 * @param options.updateFound - Result of `update`.
 */
function harness(
  orders: OrderWithRelations[],
  options: {
    enabled?: boolean
    failCreate?: boolean
    updateFound?: boolean
  } = {}
): Harness {
  const calls: string[] = []
  const saved: Harness['saved'] = []
  const statuses: Harness['statuses'] = []
  const client: OrderCalendarClient = {
    create: (event: CalendarEvent) => {
      calls.push(`create:${event.summary}`)
      if (options.failCreate) return Promise.reject(new Error('Google caído'))
      return Promise.resolve('evt-new')
    },
    remove: (eventId) => {
      calls.push(`remove:${eventId}`)
      return Promise.resolve()
    },
    update: (eventId) => {
      calls.push(`update:${eventId}`)
      return Promise.resolve(options.updateFound ?? true)
    },
  }
  const store: OrderCalendarStore = {
    listOrderIdsNeedingSync: () =>
      Promise.resolve(orders.map((candidate) => candidate.id)),
    loadOrder: (orderId) =>
      Promise.resolve(
        orders.find((candidate) => candidate.id === orderId) ?? null
      ),
    recordStatus: (patch) => {
      statuses.push(patch)
      return Promise.resolve()
    },
    saveSync: (_orderId, values) => {
      saved.push(values)
      return Promise.resolve()
    },
  }
  return {
    calls,
    saved,
    service: new OrderCalendarSync({
      appUrl: 'https://crm.example.com',
      client: options.enabled === false ? null : client,
      now: () => NOW,
      store,
      today: () => '2026-12-21',
    }),
    statuses,
  }
}

describe('OrderCalendarSync.syncOrder', () => {
  it('creates an event for a confirmed order and stores its id', async () => {
    const { calls, saved, service, statuses } = harness([order()])

    await expect(service.syncOrder('order-1')).resolves.toBe('created')
    expect(calls).toEqual(['create:P-000142 · Ana'])
    expect(saved).toEqual([{ calendarSyncedAt: NOW, googleEventId: 'evt-new' }])
    expect(statuses[0]).toMatchObject({ lastError: null, lastSyncCount: 1 })
  })

  it('updates the existing event', async () => {
    const { calls, saved, service } = harness([
      order({ googleEventId: 'evt-1' }),
    ])

    await expect(service.syncOrder('order-1')).resolves.toBe('updated')
    expect(calls).toEqual(['update:evt-1'])
    expect(saved[0]?.googleEventId).toBe('evt-1')
  })

  it('recreates the event when Google no longer has it', async () => {
    const { calls, saved, service } = harness(
      [order({ googleEventId: 'evt-gone' })],
      { updateFound: false }
    )

    await expect(service.syncOrder('order-1')).resolves.toBe('created')
    expect(calls).toEqual(['update:evt-gone', 'create:P-000142 · Ana'])
    expect(saved[0]?.googleEventId).toBe('evt-new')
  })

  it('deletes the event of a cancelled order and clears the id', async () => {
    const { calls, saved, service } = harness([
      order({ googleEventId: 'evt-1', status: 'cancelled' }),
    ])

    await expect(service.syncOrder('order-1')).resolves.toBe('deleted')
    expect(calls).toEqual(['remove:evt-1'])
    expect(saved).toEqual([{ calendarSyncedAt: NOW, googleEventId: null }])
  })

  it('does nothing for a quote without an event', async () => {
    const { calls, saved, service } = harness([order({ status: 'quote' })])

    await expect(service.syncOrder('order-1')).resolves.toBe('none')
    expect(calls).toEqual([])
    expect(saved).toEqual([])
  })

  it('is a no-op when no calendar is configured', async () => {
    const { calls, service, statuses } = harness([order()], { enabled: false })

    expect(service.enabled).toBe(false)
    await expect(service.syncOrder('order-1')).resolves.toBe('disabled')
    expect(calls).toEqual([])
    expect(statuses).toEqual([])
  })

  it('records the error instead of throwing and keeps the order pending', async () => {
    const { saved, service, statuses } = harness([order()], {
      failCreate: true,
    })

    await expect(service.syncOrder('order-1')).resolves.toBe('failed')
    expect(saved).toEqual([])
    expect(statuses).toEqual([{ lastError: 'Google caído' }])
  })
})

describe('OrderCalendarSync.syncAll', () => {
  it('syncs every pending order and records the run', async () => {
    const { calls, service, statuses } = harness([
      order(),
      order({ googleEventId: 'evt-2', id: 'order-2', status: 'cancelled' }),
    ])

    await expect(service.syncAll()).resolves.toEqual({
      disabled: false,
      failed: 0,
      synced: 2,
    })
    expect(calls).toEqual(['create:P-000142 · Ana', 'remove:evt-2'])
    expect(statuses).toEqual([
      { lastError: null, lastSyncAt: NOW, lastSyncCount: 2 },
    ])
  })

  it('keeps going after a failure and reports the first error', async () => {
    const { service, statuses } = harness([order(), order({ id: 'order-2' })], {
      failCreate: true,
    })

    await expect(service.syncAll()).resolves.toEqual({
      disabled: false,
      failed: 2,
      synced: 0,
    })
    expect(statuses).toEqual([
      { lastError: 'Google caído', lastSyncAt: NOW, lastSyncCount: 0 },
    ])
  })

  it('reports disabled without touching anything', async () => {
    const { service, statuses } = harness([order()], { enabled: false })

    await expect(service.syncAll()).resolves.toEqual({
      disabled: true,
      failed: 0,
      synced: 0,
    })
    expect(statuses).toEqual([])
  })
})
