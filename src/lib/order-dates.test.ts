import { describe, expect, it } from 'vitest'

import {
  activeDeliveryChip,
  addIsoDays,
  addMonths,
  deliveryWindow,
  formatDeliveryDate,
  formatMonthLabel,
  formatMonthShort,
  formatWeekRange,
  isoWeekRange,
  lastMonthKeys,
  mexicoCityToday,
  monthGridRange,
  monthRange,
  parseMonthParam,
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

describe('isoWeekRange', () => {
  it('returns Monday through Sunday for a midweek date', () => {
    expect(isoWeekRange('2026-12-17')).toEqual({
      from: '2026-12-14',
      to: '2026-12-20',
    })
  })

  it('keeps Monday and Sunday in their own week', () => {
    expect(isoWeekRange('2026-12-14').from).toBe('2026-12-14')
    expect(isoWeekRange('2026-12-20')).toEqual({
      from: '2026-12-14',
      to: '2026-12-20',
    })
  })

  it('crosses month and year boundaries', () => {
    expect(isoWeekRange('2027-01-01')).toEqual({
      from: '2026-12-28',
      to: '2027-01-03',
    })
  })
})

describe('monthRange', () => {
  it('returns first and last day, including leap years', () => {
    expect(monthRange('2026-12')).toEqual({
      from: '2026-12-01',
      to: '2026-12-31',
    })
    expect(monthRange('2028-02').to).toBe('2028-02-29')
    expect(monthRange('2027-02').to).toBe('2027-02-28')
  })
})

describe('addMonths and lastMonthKeys', () => {
  it('shifts across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
  })

  it('lists N months oldest first ending at the given month', () => {
    const keys = lastMonthKeys('2026-12', 12)
    expect(keys).toHaveLength(12)
    expect(keys[0]).toBe('2026-01')
    expect(keys[11]).toBe('2026-12')
    expect(lastMonthKeys('2026-02', 3)).toEqual([
      '2025-12',
      '2026-01',
      '2026-02',
    ])
  })
})

describe('parseMonthParam', () => {
  it('accepts valid months up to the current one', () => {
    expect(parseMonthParam('2026-10', '2026-12-21')).toBe('2026-10')
    expect(parseMonthParam('2026-12', '2026-12-21')).toBe('2026-12')
  })

  it('falls back to the current month for bad or future values', () => {
    expect(parseMonthParam(undefined, '2026-12-21')).toBe('2026-12')
    expect(parseMonthParam('2026-13', '2026-12-21')).toBe('2026-12')
    expect(parseMonthParam('abc', '2026-12-21')).toBe('2026-12')
    expect(parseMonthParam('2027-01', '2026-12-21')).toBe('2026-12')
  })
})

describe('parseMonthParam with allowFuture', () => {
  it('keeps future months but still rejects malformed values', () => {
    const options = { allowFuture: true }
    expect(parseMonthParam('2027-01', '2026-12-21', options)).toBe('2027-01')
    expect(parseMonthParam('2027-13', '2026-12-21', options)).toBe('2026-12')
  })
})

describe('monthGridRange', () => {
  it('extends the month to whole Monday-to-Sunday weeks', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    expect(monthGridRange('2026-12')).toEqual({
      from: '2026-11-30',
      to: '2027-01-03',
    })
  })

  it('does not extend a month that already fills whole weeks', () => {
    // February 2027 runs Monday the 1st to Sunday the 28th.
    expect(monthGridRange('2027-02')).toEqual({
      from: '2027-02-01',
      to: '2027-02-28',
    })
  })
})

describe('month and week labels', () => {
  it('formats the month label in Spanish', () => {
    expect(formatMonthLabel('2026-12')).toBe('diciembre 2026')
  })

  it('formats the short month label', () => {
    expect(formatMonthShort('2026-12')).toBe('dic')
    expect(formatMonthShort('2026-09')).toBe('sep')
  })

  it('formats the week range', () => {
    expect(formatWeekRange('2026-12-14', '2026-12-20')).toBe(
      'lun 14 – dom 20 dic'
    )
  })
})
