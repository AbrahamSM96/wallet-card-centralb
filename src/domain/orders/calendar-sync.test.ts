import { describe, expect, it } from 'vitest'

import {
  buildCalendarEvent,
  decideCalendarAction,
  summarizeOrderItems,
} from './calendar-sync'
import type { OrderItem, OrderWithRelations } from './types'

/**
 * Builds a line with sensible defaults.
 *
 * @param overrides - Fields to change.
 */
function item(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    attributes: null,
    id: 'item-1',
    name: 'Brownie',
    orderId: 'order-1',
    position: 0,
    productId: null,
    quantity: 2,
    unitCostCents: null,
    unitPriceCents: 5000,
    ...overrides,
  }
}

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
    contactPhone: '7711234567',
    createdAt: new Date('2026-12-01T00:00:00Z'),
    createdByAdminId: null,
    customerId: null,
    deliveredAt: null,
    deliveryDate: '2026-12-24',
    deliveryTime: '16:30',
    discountCents: 0,
    fulfillment: 'pickup',
    googleEventId: null,
    id: 'order-1',
    items: [item(), item({ id: 'item-2', name: 'Pastel', quantity: 1 })],
    notes: null,
    orderNumber: 'P-000142',
    payments: [],
    shippingChargedCents: 0,
    shippingCostCents: 0,
    sourceText: null,
    stampedAt: null,
    status: 'confirmed',
    updatedAt: new Date('2026-12-01T00:00:00Z'),
    zone: null,
    ...overrides,
  }
}

describe('decideCalendarAction', () => {
  it('creates an event for a sale without one and updates one that has it', () => {
    expect(
      decideCalendarAction({ googleEventId: null, status: 'confirmed' })
    ).toBe('create')
    expect(
      decideCalendarAction({ googleEventId: null, status: 'delivered' })
    ).toBe('create')
    expect(
      decideCalendarAction({ googleEventId: 'evt', status: 'confirmed' })
    ).toBe('update')
    expect(
      decideCalendarAction({ googleEventId: 'evt', status: 'delivered' })
    ).toBe('update')
  })

  it('deletes the event of a cancelled order or a quote', () => {
    expect(
      decideCalendarAction({ googleEventId: 'evt', status: 'cancelled' })
    ).toBe('delete')
    expect(
      decideCalendarAction({ googleEventId: 'evt', status: 'quote' })
    ).toBe('delete')
  })

  it('does nothing for a cancelled order or quote without an event', () => {
    expect(
      decideCalendarAction({ googleEventId: null, status: 'cancelled' })
    ).toBe('none')
    expect(decideCalendarAction({ googleEventId: null, status: 'quote' })).toBe(
      'none'
    )
  })
})

describe('buildCalendarEvent', () => {
  it('builds a one-hour timed event with title and order id', () => {
    const event = buildCalendarEvent(order(), 'https://crm.example.com/')

    expect(event.summary).toBe('P-000142 · Ana · 2× Brownie, 1× Pastel')
    expect(event.orderId).toBe('order-1')
    expect(event.timing).toEqual({
      allDay: false,
      end: '2026-12-24T17:30:00',
      start: '2026-12-24T16:30:00',
    })
  })

  it('rolls the end into the next day for a late event', () => {
    const event = buildCalendarEvent(
      order({ deliveryTime: '23:30' }),
      'https://crm.example.com'
    )

    expect(event.timing).toEqual({
      allDay: false,
      end: '2026-12-25T00:30:00',
      start: '2026-12-24T23:30:00',
    })
  })

  it('builds an all-day event when there is no time', () => {
    const event = buildCalendarEvent(
      order({ deliveryTime: null }),
      'https://crm.example.com'
    )

    expect(event.timing).toEqual({
      allDay: true,
      endDate: '2026-12-25',
      startDate: '2026-12-24',
    })
  })

  it('describes delivery, phone, money, notes and the order link', () => {
    const event = buildCalendarEvent(
      order({
        address: 'Calle 1',
        fulfillment: 'delivery',
        notes: 'Sin nueces',
        payments: [
          {
            amountCents: 5000,
            createdAt: new Date(),
            createdByAdminId: null,
            id: 'pay-1',
            kind: 'deposit',
            method: 'cash',
            orderId: 'order-1',
            paidAt: new Date(),
          },
        ],
        zone: 'Centro',
      }),
      'https://crm.example.com/'
    )

    expect(event.description).toContain('- 2× Brownie')
    expect(event.description).toContain(
      'Entrega a domicilio: Calle 1 · Zona: Centro'
    )
    expect(event.description).toContain('Teléfono: 7711234567')
    expect(event.description).toContain('Total: $150 · Pendiente: $100')
    expect(event.description).toContain('Notas: Sin nueces')
    expect(event.description).toContain(
      'Pedido: https://crm.example.com/admin/pedidos/order-1'
    )
  })

  it('truncates a long product list in the title', () => {
    const items = Array.from({ length: 20 }, (_, index) =>
      item({
        id: `i${index}`,
        name: 'Caja de brownies surtidos',
        position: index,
      })
    )
    const event = buildCalendarEvent(order({ items }), 'https://x.test')

    expect(event.summary.length).toBeLessThanOrEqual(120)
    expect(event.summary.endsWith('…')).toBe(true)
    expect(event.summary.startsWith('P-000142 · Ana · 2× Caja')).toBe(true)
  })
})

describe('summarizeOrderItems', () => {
  it('returns an empty string without lines', () => {
    expect(summarizeOrderItems([])).toBe('')
  })

  it('keeps short summaries intact', () => {
    expect(summarizeOrderItems([item()])).toBe('2× Brownie')
  })
})
