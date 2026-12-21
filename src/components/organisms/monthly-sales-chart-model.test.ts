import { describe, expect, it } from 'vitest'

import {
  buildChartModel,
  formatAxisPesos,
  niceStep,
} from './monthly-sales-chart-model'

describe('formatAxisPesos', () => {
  it('formats small and thousand amounts compactly', () => {
    expect(formatAxisPesos(0)).toBe('$0')
    expect(formatAxisPesos(50_000)).toBe('$500')
    expect(formatAxisPesos(1_200_000)).toBe('$12k')
    expect(formatAxisPesos(150_000)).toBe('$1.5k')
    expect(formatAxisPesos(-200_000)).toBe('-$2k')
  })
})

describe('niceStep', () => {
  it('returns 1/2/5 multiples with at most four intervals', () => {
    expect(niceStep(1_000_000)).toBe(500_000)
    expect(niceStep(0)).toBe(50)
    expect(niceStep(800_000)).toBe(200_000)
  })
})

describe('buildChartModel', () => {
  const series = [
    {
      hasIncomplete: false,
      month: '2026-11',
      profitCents: 50_000,
      revenueCents: 100_000,
    },
    {
      hasIncomplete: true,
      month: '2026-12',
      profitCents: -20_000,
      revenueCents: 40_000,
    },
  ]

  it('places bars above the baseline and negative profit below it', () => {
    const model = buildChartModel(series)
    const [first, second] = model.groups
    expect(first?.revenue.y).toBeLessThan(model.zeroY)
    expect(first?.revenue.height).toBeGreaterThan(first?.profit.height ?? 0)
    expect(second?.profit.y).toBeCloseTo(model.zeroY)
    expect(second?.profit.height).toBeGreaterThan(0)
    expect(second?.hasIncomplete).toBe(true)
    expect(first?.label).toBe('nov')
    expect(first?.year).toBe('2026')
    expect(second?.year).toBeNull()
  })

  it('handles an all-zero series without NaN', () => {
    const model = buildChartModel([
      {
        hasIncomplete: false,
        month: '2026-12',
        profitCents: 0,
        revenueCents: 0,
      },
    ])
    expect(model.groups[0]?.revenue.height).toBe(0)
    expect(Number.isFinite(model.zeroY)).toBe(true)
    expect(model.ticks.length).toBeGreaterThan(1)
  })
})
