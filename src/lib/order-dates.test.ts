import { describe, expect, it } from 'vitest'

import {
  activeDeliveryChip,
  addIsoDays,
  deliveryWindow,
  formatDeliveryDate,
  mexicoCityToday,
} from './order-dates'

describe('addIsoDays', () => {
  it('crosses month and year boundaries', () => {
    expect(addIsoDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addIsoDays('2027-03-01', -1)).toBe('2027-02-28')
  })
})

describe('deliveryWindow', () => {
  it('returns today and tomorrow as single-day windows', () => {
    expect(deliveryWindow('today', '2026-12-03')).toEqual({
      from: '2026-12-03',
      to: '2026-12-03',
    })
    expect(deliveryWindow('tomorrow', '2026-12-03')).toEqual({
      from: '2026-12-04',
      to: '2026-12-04',
    })
  })

  it('runs the week from today through the coming Sunday', () => {
    // 2026-12-03 is a Thursday; the coming Sunday is 2026-12-06.
    expect(deliveryWindow('week', '2026-12-03')).toEqual({
      from: '2026-12-03',
      to: '2026-12-06',
    })
    // On a Sunday the week is just that day.
    expect(deliveryWindow('week', '2026-12-06')).toEqual({
      from: '2026-12-06',
      to: '2026-12-06',
    })
  })
})

describe('activeDeliveryChip', () => {
  const today = '2026-12-03'

  it('reports all when no window is set and custom for foreign windows', () => {
    expect(activeDeliveryChip(null, null, today)).toBe('all')
    expect(activeDeliveryChip('2026-01-01', '2026-01-09', today)).toBe('custom')
  })

  it('matches the quick chips by their windows', () => {
    expect(activeDeliveryChip('2026-12-03', '2026-12-03', today)).toBe('today')
    expect(activeDeliveryChip('2026-12-04', '2026-12-04', today)).toBe(
      'tomorrow'
    )
    expect(activeDeliveryChip('2026-12-03', '2026-12-06', today)).toBe('week')
  })
})

describe('mexicoCityToday', () => {
  it('uses the Mexico City calendar day, not UTC', () => {
    // 2026-12-04 03:00 UTC is still 2026-12-03 at night in Mexico City.
    expect(mexicoCityToday(new Date('2026-12-04T03:00:00Z'))).toBe('2026-12-03')
  })
})

describe('formatDeliveryDate', () => {
  it('formats without shifting the calendar day', () => {
    expect(formatDeliveryDate('2026-12-03')).toBe('jue 3 de dic')
  })
})
