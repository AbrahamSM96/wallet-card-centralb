import { describe, expect, it } from 'vitest'

import {
  buildSalesReport,
  reportQueryRange,
  type ReportSourceOrder,
} from './sales-report'

/**
 * Builds a source order with one line.
 *
 * @param id - Order id and number suffix.
 * @param deliveryDate - Delivery date.
 * @param unitCostCents - Stored line cost.
 */
function order(
  id: string,
  deliveryDate: string,
  unitCostCents: number | null = 1000
): ReportSourceOrder {
  return {
    contactName: `Cliente ${id}`,
    deliveryDate,
    discountCents: 0,
    id,
    items: [
      {
        currentProductCostCents: null,
        currentProductName: null,
        name: 'Brownie',
        productId: 'brownie',
        quantity: 1,
        unitCostCents,
        unitPriceCents: 3000,
      },
    ],
    orderNumber: `P-${id}`,
    shippingChargedCents: 0,
    shippingCostCents: 0,
  }
}

describe('reportQueryRange', () => {
  it('covers the 12-month series through the end of the selected month', () => {
    expect(reportQueryRange('2026-12', '2026-12-21')).toEqual({
      from: '2026-01-01',
      to: '2026-12-31',
    })
  })

  it('extends to the current week when viewing an older month', () => {
    expect(reportQueryRange('2026-10', '2026-12-21')).toEqual({
      from: '2025-11-01',
      to: '2026-12-27',
    })
  })
})

describe('buildSalesReport', () => {
  const orders = [
    order('1', '2026-12-14'),
    order('2', '2026-12-20', null),
    order('3', '2026-12-05'),
    order('4', '2026-11-30'),
  ]

  it('separates week and month summaries', () => {
    const report = buildSalesReport(orders, '2026-12', '2026-12-17')
    expect(report.weekRange).toEqual({ from: '2026-12-14', to: '2026-12-20' })
    expect(report.weekSummary.orderCount).toBe(2)
    expect(report.weekSummary.incompleteCount).toBe(1)
    expect(report.monthSummary.orderCount).toBe(3)
    expect(report.monthSummary.profitCents).toBe(4000)
  })

  it('lists incomplete orders of the month with their total', () => {
    const report = buildSalesReport(orders, '2026-12', '2026-12-17')
    expect(report.incompleteOrders).toEqual([
      {
        contactName: 'Cliente 2',
        deliveryDate: '2026-12-20',
        id: '2',
        orderNumber: 'P-2',
        totalCents: 3000,
      },
    ])
  })

  it('builds a 12-month series ending at the selected month', () => {
    const report = buildSalesReport(orders, '2026-12', '2026-12-17')
    expect(report.monthlySeries).toHaveLength(12)
    expect(report.monthlySeries[11]?.month).toBe('2026-12')
    expect(report.monthlySeries[10]?.revenueCents).toBe(3000)
  })

  it('ranks products of the selected month only', () => {
    const report = buildSalesReport(orders, '2026-11', '2026-12-17')
    expect(report.topProducts).toEqual([
      {
        name: 'Brownie',
        productId: 'brownie',
        quantity: 1,
        revenueCents: 3000,
      },
    ])
  })
})
