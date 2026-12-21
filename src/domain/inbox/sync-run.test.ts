import { describe, expect, it } from 'vitest'

import {
  isWhatsAppSyncOverdue,
  nextWhatsAppSyncAt,
  syncFinishSchema,
} from './sync-run'

const NOW = new Date('2026-12-15T18:00:00.000Z')

const minutesFrom = (base: Date, minutes: number): Date =>
  new Date(base.getTime() + minutes * 60_000)

describe('nextWhatsAppSyncAt', () => {
  it('expects the next run four hours after the last one', () => {
    expect(nextWhatsAppSyncAt(NOW)).toEqual(minutesFrom(NOW, 240))
  })
})

describe('isWhatsAppSyncOverdue', () => {
  it('waits fifteen minutes past the expected run before warning', () => {
    expect(isWhatsAppSyncOverdue(NOW, minutesFrom(NOW, -10))).toBe(false)
    expect(isWhatsAppSyncOverdue(NOW, minutesFrom(NOW, 15))).toBe(false)
    expect(isWhatsAppSyncOverdue(NOW, minutesFrom(NOW, 16))).toBe(true)
  })
})

describe('syncFinishSchema', () => {
  it('accepts a count with or without an error', () => {
    expect(syncFinishSchema.parse({ accepted: 3, error: null })).toEqual({
      accepted: 3,
      error: null,
    })
    expect(
      syncFinishSchema.safeParse({ accepted: 0, error: 'x' }).success
    ).toBe(true)
  })

  it('rejects negative counts and oversized errors', () => {
    expect(
      syncFinishSchema.safeParse({ accepted: -1, error: null }).success
    ).toBe(false)
    expect(
      syncFinishSchema.safeParse({ accepted: 0, error: 'x'.repeat(501) })
        .success
    ).toBe(false)
  })
})
