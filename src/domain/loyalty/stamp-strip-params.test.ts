import { describe, expect, it } from 'vitest'

import { stampStripSearchParamsSchema } from './stamp-strip-params'

describe('stamp strip parameters', () => {
  it('accepts integer stamp and row-size values', () => {
    expect(
      stampStripSearchParamsSchema.parse({ perReward: '4', stamps: '7' })
    ).toEqual({ perReward: 4, size: 'google', stamps: 7 })
  })

  it('rejects missing, negative, fractional, and excessive values', () => {
    expect(stampStripSearchParamsSchema.safeParse({}).success).toBe(false)
    expect(
      stampStripSearchParamsSchema.safeParse({ perReward: 4, stamps: -1 })
        .success
    ).toBe(false)
    expect(
      stampStripSearchParamsSchema.safeParse({ perReward: 2.5, stamps: 1 })
        .success
    ).toBe(false)
    expect(
      stampStripSearchParamsSchema.safeParse({ perReward: 13, stamps: 1 })
        .success
    ).toBe(false)
  })
})
