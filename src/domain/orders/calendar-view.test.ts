import { describe, expect, it } from 'vitest'

import { buildMonthGrid, listBusyDays, sortDayOrders } from './calendar-view'
import type { CalendarOrder } from './views'

/**
 * Builds a calendar order with sensible defaults.
 *
 * @param overrides - Fields to change.
 */
function order(overrides: Partial<CalendarOrder> = {}): CalendarOrder {
  return {
    contactName: 'Ana',
    deliveryDate: '2026-12-24',
    deliveryTime: null,
    id: 'order-1',
    itemsSummary: '2× Brownie',
    orderNumber: 'P-000001',
    status: 'confirmed',
    ...overrides,
  }
}

describe('buildMonthGrid', () => {
  it('starts on Monday and covers whole weeks', () => {
    const weeks = buildMonthGrid('2026-12', [], '2026-12-21')

    expect(weeks).toHaveLength(5)
    expect(weeks[0]?.[0]?.date).toBe('2026-11-30')
    expect(weeks[0]?.[0]?.inMonth).toBe(false)
    expect(weeks[0]?.[1]?.date).toBe('2026-12-01')
    expect(weeks[4]?.[6]?.date).toBe('2027-01-03')
  })

  it('marks today and places orders on their day', () => {
    const weeks = buildMonthGrid(
      '2026-12',
      [order({ id: 'a' }), order({ deliveryDate: '2026-12-25', id: 'b' })],
      '2026-12-24'
    )
    const days = weeks.flat()

    expect(days.find((day) => day.isToday)?.date).toBe('2026-12-24')
    expect(days.find((day) => day.date === '2026-12-24')?.orders).toHaveLength(
      1
    )
    expect(days.find((day) => day.date === '2026-12-25')?.orders[0]?.id).toBe(
      'b'
    )
  })
})

describe('sortDayOrders', () => {
  it('puts all-day orders first, then by time', () => {
    const sorted = sortDayOrders([
      order({ deliveryTime: '16:30', id: 'late' }),
      order({ deliveryTime: '09:00', id: 'early' }),
      order({ deliveryTime: null, id: 'all-day' }),
    ])

    expect(sorted.map((item) => item.id)).toEqual(['all-day', 'early', 'late'])
  })
})

describe('listBusyDays', () => {
  it('keeps only days of the month that have orders', () => {
    const days = listBusyDays(
      '2026-12',
      [
        order({ deliveryDate: '2026-12-24' }),
        order({ deliveryDate: '2027-01-02', id: 'next-month' }),
      ],
      '2026-12-21'
    )

    expect(days.map((day) => day.date)).toEqual(['2026-12-24'])
  })
})
