import { describe, expect, it } from 'vitest'

import { parseOrderListFilters, statusesForFilter } from './filters'
import {
  calculateOrderTotals,
  canTransition,
  createOrderFormSchema,
  discountExceedsSubtotal,
  formatOrderNumber,
  isEditable,
  isReadyToStamp,
  nextStatuses,
  orderStampStatus,
  paymentFormSchema,
  updateOrderFormSchema,
} from './order'
import { phoneMatchKey } from './phone'
import { ORDER_STATUSES } from './types'

const baseForm = {
  address: '',
  channel: 'whatsapp',
  contactName: 'Ana',
  contactPhone: '771 123 4567',
  customerId: '',
  deliveryDate: '2026-12-24',
  deliveryTime: '16:30',
  discount: '',
  fulfillment: 'pickup',
  items: JSON.stringify([{ productId: 'mini-brownies-16', quantity: 2 }]),
  notes: '',
  shipping: '',
  shippingCost: '',
  zone: '',
}

describe('calculateOrderTotals', () => {
  it('computes subtotal, total, cost, profit and balance', () => {
    const totals = calculateOrderTotals({
      discountCents: 1000,
      items: [
        { quantity: 2, unitCostCents: 4000, unitPriceCents: 15_000 },
        { quantity: 1, unitCostCents: 2000, unitPriceCents: 5000 },
      ],
      payments: [{ amountCents: 10_000 }],
      shippingChargedCents: 3000,
      shippingCostCents: 2500,
    })

    expect(totals).toEqual({
      costCents: 12_500,
      discountCents: 1000,
      paidCents: 10_000,
      pendingCents: 27_000,
      profitCents: 24_500,
      shippingChargedCents: 3000,
      subtotalCents: 35_000,
      totalCents: 37_000,
    })
  })

  it('returns null cost and profit when any line has no cost', () => {
    const totals = calculateOrderTotals({
      discountCents: 0,
      items: [
        { quantity: 1, unitCostCents: 1000, unitPriceCents: 5000 },
        { quantity: 1, unitCostCents: null, unitPriceCents: 5000 },
      ],
      payments: [],
      shippingChargedCents: 0,
      shippingCostCents: 0,
    })

    expect(totals.costCents).toBeNull()
    expect(totals.profitCents).toBeNull()
    expect(totals.totalCents).toBe(10_000)
  })

  it('reports a negative balance as credit when overpaid', () => {
    const totals = calculateOrderTotals({
      discountCents: 0,
      items: [{ quantity: 1, unitCostCents: 0, unitPriceCents: 10_000 }],
      payments: [{ amountCents: 12_000 }],
      shippingChargedCents: 0,
      shippingCostCents: 0,
    })

    expect(totals.pendingCents).toBe(-2000)
  })

  it('never lets the total go below zero', () => {
    const totals = calculateOrderTotals({
      discountCents: 99_999,
      items: [{ quantity: 1, unitCostCents: 0, unitPriceCents: 1000 }],
      payments: [],
      shippingChargedCents: 0,
      shippingCostCents: 0,
    })

    expect(totals.totalCents).toBe(0)
  })
})

describe('discountExceedsSubtotal', () => {
  it('rejects a discount above the subtotal only', () => {
    expect(discountExceedsSubtotal(1001, 1000)).toBe(true)
    expect(discountExceedsSubtotal(1000, 1000)).toBe(false)
  })
})

describe('status transitions', () => {
  it('allows quote to confirmed to delivered and cancellation before delivery', () => {
    expect(canTransition('quote', 'confirmed')).toBe(true)
    expect(canTransition('quote', 'cancelled')).toBe(true)
    expect(canTransition('confirmed', 'delivered')).toBe(true)
    expect(canTransition('confirmed', 'cancelled')).toBe(true)
  })

  it('rejects skipping, going back and leaving final states', () => {
    expect(canTransition('quote', 'delivered')).toBe(false)
    expect(canTransition('confirmed', 'quote')).toBe(false)
    for (const target of ORDER_STATUSES) {
      expect(canTransition('delivered', target)).toBe(false)
      expect(canTransition('cancelled', target)).toBe(false)
    }
    expect(nextStatuses('delivered')).toEqual([])
  })

  it('edits only quotes and confirmed orders', () => {
    expect(isEditable('quote')).toBe(true)
    expect(isEditable('confirmed')).toBe(true)
    expect(isEditable('delivered')).toBe(false)
    expect(isEditable('cancelled')).toBe(false)
  })
})

describe('formatOrderNumber', () => {
  it('pads to six digits', () => {
    expect(formatOrderNumber(142)).toBe('P-000142')
    expect(formatOrderNumber(1_234_567)).toBe('P-1234567')
  })
})

describe('orderStampStatus', () => {
  it('distinguishes stamped, ready, no card and not delivered', () => {
    const now = new Date()
    expect(orderStampStatus('delivered', now, true)).toBe('stamped')
    expect(orderStampStatus('delivered', null, true)).toBe('ready')
    expect(orderStampStatus('delivered', null, false)).toBe('no_card')
    expect(orderStampStatus('confirmed', null, true)).toBe('not_delivered')
  })
})

describe('isReadyToStamp', () => {
  it('is true only for delivered, unstamped orders with an active card', () => {
    expect(isReadyToStamp('delivered', null, true)).toBe(true)
    expect(isReadyToStamp('delivered', new Date(), true)).toBe(false)
    expect(isReadyToStamp('delivered', null, false)).toBe(false)
    expect(isReadyToStamp('confirmed', null, true)).toBe(false)
  })
})

describe('phoneMatchKey', () => {
  it('matches formatted and international phones by their last ten digits', () => {
    expect(phoneMatchKey('+52 771 123 4567')).toBe('7711234567')
    expect(phoneMatchKey('(771) 123-4567')).toBe('7711234567')
    expect(phoneMatchKey('1234')).toBeNull()
    expect(phoneMatchKey(null)).toBeNull()
  })
})

describe('createOrderFormSchema', () => {
  it('converts pesos to cents and parses the items JSON', () => {
    const parsed = createOrderFormSchema.parse({
      ...baseForm,
      depositAmount: '100.50',
      depositMethod: 'cash',
      discount: '10',
      items: JSON.stringify([
        { productId: 'mini-brownies-16', quantity: '2' },
        {
          attributes: { flavor: 'chocolate', servings: '20' },
          cost: '300',
          name: 'Pastel',
          price: '650.5',
          quantity: 1,
        },
      ]),
      shipping: '35',
      status: 'confirmed',
    })

    expect(parsed.discountCents).toBe(1000)
    expect(parsed.shippingChargedCents).toBe(3500)
    expect(parsed.initialPayment).toEqual({
      amountCents: 10_050,
      kind: 'deposit',
      method: 'cash',
      paidAt: null,
    })
    expect(parsed.items[0]).toMatchObject({
      productId: 'mini-brownies-16',
      quantity: 2,
      unitPriceCents: null,
    })
    expect(parsed.items[1]).toMatchObject({
      attributes: { flavor: 'chocolate', servings: 20 },
      name: 'Pastel',
      productId: null,
      unitCostCents: 30_000,
      unitPriceCents: 65_050,
    })
  })

  it('requires a name and price on custom lines', () => {
    const result = createOrderFormSchema.safeParse({
      ...baseForm,
      items: JSON.stringify([{ quantity: 1 }]),
      status: 'quote',
    })

    expect(result.success).toBe(false)
  })

  it('requires an address for delivery and drops it for pickup', () => {
    const missing = createOrderFormSchema.safeParse({
      ...baseForm,
      fulfillment: 'delivery',
      status: 'quote',
    })
    const pickup = createOrderFormSchema.parse({
      ...baseForm,
      address: 'Calle 1',
      status: 'quote',
      zone: 'Centro',
    })

    expect(missing.success).toBe(false)
    expect(pickup.address).toBeNull()
    expect(pickup.zone).toBeNull()
  })

  it('requires a customer or a contact name', () => {
    const result = createOrderFormSchema.safeParse({
      ...baseForm,
      contactName: '',
      status: 'quote',
    })

    expect(result.success).toBe(false)
  })

  it('rejects cancelled as an initial status, empty items and amounts over the cap', () => {
    expect(
      createOrderFormSchema.safeParse({ ...baseForm, status: 'cancelled' })
        .success
    ).toBe(false)
    expect(
      createOrderFormSchema.safeParse({
        ...baseForm,
        items: '[]',
        status: 'quote',
      }).success
    ).toBe(false)
    expect(
      createOrderFormSchema.safeParse({
        ...baseForm,
        shipping: '1000000.01',
        status: 'quote',
      }).success
    ).toBe(false)
  })

  it('requires a method when a deposit is given', () => {
    const result = createOrderFormSchema.safeParse({
      ...baseForm,
      depositAmount: '50',
      status: 'confirmed',
    })

    expect(result.success).toBe(false)
  })

  it('rejects invalid items JSON and invalid dates', () => {
    expect(
      createOrderFormSchema.safeParse({
        ...baseForm,
        items: 'not json',
        status: 'quote',
      }).success
    ).toBe(false)
    expect(
      createOrderFormSchema.safeParse({
        ...baseForm,
        deliveryDate: '2026-02-31',
        status: 'quote',
      }).success
    ).toBe(false)
  })
})

describe('updateOrderFormSchema', () => {
  it('parses the shared fields without status or deposit', () => {
    const parsed = updateOrderFormSchema.parse(baseForm)

    expect(parsed.contactName).toBe('Ana')
    expect(parsed.customerId).toBeNull()
    expect('status' in parsed).toBe(false)
  })

  it('accepts a 24-hour delivery time and turns blank into null', () => {
    expect(updateOrderFormSchema.parse(baseForm).deliveryTime).toBe('16:30')
    expect(
      updateOrderFormSchema.parse({ ...baseForm, deliveryTime: '09:05' })
        .deliveryTime
    ).toBe('09:05')
    expect(
      updateOrderFormSchema.parse({ ...baseForm, deliveryTime: '' })
        .deliveryTime
    ).toBeNull()
  })

  it.each(['4 pm', '24:00', '7:30', '12:60', 'tarde'])(
    'rejects the delivery time %s',
    (deliveryTime) => {
      const parsed = updateOrderFormSchema.safeParse({
        ...baseForm,
        deliveryTime,
      })

      expect(parsed.success).toBe(false)
    }
  )
})

describe('paymentFormSchema', () => {
  it('parses amount, method, kind and optional date', () => {
    const parsed = paymentFormSchema.parse({
      amount: '250',
      kind: 'balance',
      method: 'transfer',
      paidDate: '2026-12-01',
    })

    expect(parsed.amountCents).toBe(25_000)
    expect(parsed.paidAt?.toISOString()).toBe('2026-12-01T12:00:00.000Z')
  })

  it('rejects zero amounts', () => {
    expect(
      paymentFormSchema.safeParse({
        amount: '0',
        kind: 'deposit',
        method: 'cash',
      }).success
    ).toBe(false)
  })
})

describe('parseOrderListFilters', () => {
  it('falls back to all with no filters on invalid params', () => {
    expect(
      parseOrderListFilters({ canal: 'x', desde: '2026-13-01', estado: 'zzz' })
    ).toEqual({
      channel: null,
      deliveryFrom: null,
      deliveryTo: null,
      query: '',
      readyToStamp: false,
      status: 'all',
    })
  })

  it('reads valid params and expands status filters', () => {
    const filters = parseOrderListFilters({
      canal: 'instagram',
      desde: '2026-12-01',
      estado: 'delivered',
      hasta: '2026-12-31',
      q: '  P-000142 ',
      sellar: '1',
    })

    expect(filters).toMatchObject({
      channel: 'instagram',
      deliveryFrom: '2026-12-01',
      deliveryTo: '2026-12-31',
      query: 'P-000142',
      readyToStamp: true,
      status: 'delivered',
    })
    expect(statusesForFilter('pending')).toEqual(['quote', 'confirmed'])
    expect(statusesForFilter('all')).toBeNull()
    expect(statusesForFilter('delivered')).toEqual(['delivered'])
  })
})
