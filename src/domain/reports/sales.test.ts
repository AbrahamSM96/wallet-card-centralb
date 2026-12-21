import { describe, expect, it } from 'vitest'

import {
  effectiveLineCost,
  groupByMonth,
  orderReportTotals,
  type ReportLine,
  type ReportOrder,
  summarizeSales,
  topProducts,
} from './sales'

/**
 * Builds a line with sensible defaults.
 *
 * @param overrides - Fields to change.
 */
function line(overrides: Partial<ReportLine> = {}): ReportLine {
  return {
    currentProductCostCents: null,
    currentProductName: null,
    name: 'Brownie',
    productId: 'brownie',
    quantity: 1,
    unitCostCents: 1000,
    unitPriceCents: 3000,
    ...overrides,
  }
}

/**
 * Builds an order with sensible defaults.
 *
 * @param overrides - Fields to change.
 */
function order(overrides: Partial<ReportOrder> = {}): ReportOrder {
  return {
    deliveryDate: '2026-12-10',
    discountCents: 0,
    items: [line()],
    shippingChargedCents: 0,
    shippingCostCents: 0,
    ...overrides,
  }
}

describe('effectiveLineCost', () => {
  it('prefers the stored cost, then the current product cost', () => {
    expect(
      effectiveLineCost({ currentProductCostCents: 500, unitCostCents: 800 })
    ).toBe(800)
    expect(
      effectiveLineCost({ currentProductCostCents: 500, unitCostCents: null })
    ).toBe(500)
  })

  it('keeps a stored zero cost instead of falling back', () => {
    expect(
      effectiveLineCost({ currentProductCostCents: 500, unitCostCents: 0 })
    ).toBe(0)
  })

  it('returns null when nothing is known', () => {
    expect(
      effectiveLineCost({ currentProductCostCents: null, unitCostCents: null })
    ).toBeNull()
  })
})

describe('orderReportTotals', () => {
  it('adds shipping charged and subtracts discount from revenue', () => {
    const totals = orderReportTotals(
      order({
        discountCents: 500,
        items: [line({ quantity: 2 })],
        shippingChargedCents: 4000,
        shippingCostCents: 3500,
      })
    )
    expect(totals.revenueCents).toBe(6000 + 4000 - 500)
    expect(totals.costCents).toBe(2000 + 3500)
  })

  it('floors revenue at zero', () => {
    expect(
      orderReportTotals(order({ discountCents: 99999 })).revenueCents
    ).toBe(0)
  })

  it('falls back to the current product cost for lines without cost', () => {
    const totals = orderReportTotals(
      order({
        items: [
          line({
            currentProductCostCents: 700,
            quantity: 2,
            unitCostCents: null,
          }),
        ],
      })
    )
    expect(totals.costCents).toBe(1400)
  })

  it('returns null cost when any line is unknown', () => {
    const totals = orderReportTotals(
      order({
        items: [line(), line({ unitCostCents: null })],
      })
    )
    expect(totals.costCents).toBeNull()
    expect(totals.revenueCents).toBe(6000)
  })
})

describe('summarizeSales', () => {
  it('returns zeros for no orders', () => {
    expect(summarizeSales([])).toEqual({
      avgTicketCents: 0,
      costCents: 0,
      incompleteCount: 0,
      incompleteRevenueCents: 0,
      orderCount: 0,
      profitCents: 0,
      revenueCents: 0,
    })
  })

  it('sums revenue, cost and profit of complete orders', () => {
    const summary = summarizeSales([
      order(),
      order({ items: [line({ quantity: 2, unitCostCents: 1500 })] }),
    ])
    expect(summary.revenueCents).toBe(3000 + 6000)
    expect(summary.costCents).toBe(1000 + 3000)
    expect(summary.profitCents).toBe(9000 - 4000)
    expect(summary.orderCount).toBe(2)
    expect(summary.avgTicketCents).toBe(4500)
    expect(summary.incompleteCount).toBe(0)
  })

  it('excludes incomplete orders from cost and profit but not revenue', () => {
    const summary = summarizeSales([
      order(),
      order({ items: [line({ unitCostCents: null })] }),
    ])
    expect(summary.revenueCents).toBe(6000)
    expect(summary.costCents).toBe(1000)
    expect(summary.profitCents).toBe(2000)
    expect(summary.incompleteCount).toBe(1)
    expect(summary.incompleteRevenueCents).toBe(3000)
  })

  it('rounds the average ticket', () => {
    const summary = summarizeSales([
      order({ items: [line({ unitPriceCents: 1000 })] }),
      order({ items: [line({ unitPriceCents: 1001 })] }),
    ])
    expect(summary.avgTicketCents).toBe(1001)
  })
})

describe('groupByMonth', () => {
  it('buckets by delivery month and fills empty months', () => {
    const series = groupByMonth(
      [
        order({ deliveryDate: '2026-11-30' }),
        order({ deliveryDate: '2026-12-01' }),
        order({
          deliveryDate: '2026-12-31',
          items: [line({ unitCostCents: null })],
        }),
      ],
      ['2026-10', '2026-11', '2026-12']
    )
    expect(series).toEqual([
      {
        hasIncomplete: false,
        month: '2026-10',
        profitCents: 0,
        revenueCents: 0,
      },
      {
        hasIncomplete: false,
        month: '2026-11',
        profitCents: 2000,
        revenueCents: 3000,
      },
      {
        hasIncomplete: true,
        month: '2026-12',
        profitCents: 2000,
        revenueCents: 6000,
      },
    ])
  })
})

describe('topProducts', () => {
  it('groups catalog lines by product and uses the current name', () => {
    const result = topProducts([
      order({
        items: [
          line({
            currentProductName: 'Brownie Clásico',
            name: 'Brownie viejo',
          }),
          line({ name: 'Brownie', quantity: 2 }),
        ],
      }),
    ])
    expect(result).toEqual([
      {
        name: 'Brownie Clásico',
        productId: 'brownie',
        quantity: 3,
        revenueCents: 9000,
      },
    ])
  })

  it('uses the current name when present', () => {
    const result = topProducts([
      order({
        items: [line({ currentProductName: 'Brownie Clásico' })],
      }),
    ])
    expect(result[0]?.name).toBe('Brownie Clásico')
  })

  it('groups custom lines by normalized name; unnamed ones as Personalizados', () => {
    const result = topProducts([
      order({
        items: [
          line({ name: 'Pastel 3 leches', productId: null, quantity: 1 }),
          line({ name: ' pastel  3 LECHES ', productId: null, quantity: 1 }),
          line({ name: 'Galletas', productId: null }),
          line({ name: '', productId: null }),
        ],
      }),
    ])
    expect(result).toEqual([
      {
        name: 'Pastel 3 leches',
        productId: null,
        quantity: 2,
        revenueCents: 6000,
      },
      { name: 'Galletas', productId: null, quantity: 1, revenueCents: 3000 },
      {
        name: 'Personalizados',
        productId: null,
        quantity: 1,
        revenueCents: 3000,
      },
    ])
  })

  it('ranks by revenue, breaks ties by quantity and applies the limit', () => {
    const items = [
      line({ name: 'A', productId: 'a', quantity: 1, unitPriceCents: 5000 }),
      line({ name: 'B', productId: 'b', quantity: 3, unitPriceCents: 100 }),
      line({ name: 'C', productId: 'c', quantity: 1, unitPriceCents: 9000 }),
      line({ name: 'D', productId: 'd', quantity: 2, unitPriceCents: 150 }),
    ]
    expect(topProducts([order({ items })]).map((p) => p.name)).toEqual([
      'C',
      'A',
      'B',
      'D',
    ])
    expect(topProducts([order({ items })], 2)).toHaveLength(2)
  })

  it('returns an empty list for no orders', () => {
    expect(topProducts([])).toEqual([])
  })
})
