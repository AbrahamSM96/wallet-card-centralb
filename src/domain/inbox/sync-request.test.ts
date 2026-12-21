import { describe, expect, it } from 'vitest'

import {
  isSyncInFlight,
  syncFinishSchema,
  syncRequestState,
} from './sync-request'

const NOW = new Date('2026-12-15T18:00:00.000Z')

const minutesAgo = (minutes: number): Date =>
  new Date(NOW.getTime() - minutes * 60_000)

describe('syncRequestState', () => {
  it('is idle without a request or a running sync', () => {
    expect(syncRequestState(null, NOW)).toBe('idle')
    expect(syncRequestState({ requestedAt: null, startedAt: null }, NOW)).toBe(
      'idle'
    )
  })

  it('waits for the Mac, then stalls after three minutes', () => {
    expect(
      syncRequestState({ requestedAt: minutesAgo(2), startedAt: null }, NOW)
    ).toBe('requested')
    expect(
      syncRequestState({ requestedAt: minutesAgo(4), startedAt: null }, NOW)
    ).toBe('stalled')
  })

  it('runs once claimed, then stalls after fifteen minutes', () => {
    expect(
      syncRequestState({ requestedAt: null, startedAt: minutesAgo(5) }, NOW)
    ).toBe('running')
    expect(
      syncRequestState({ requestedAt: null, startedAt: minutesAgo(16) }, NOW)
    ).toBe('stalled')
  })

  it('prefers the running sync over a newer request', () => {
    expect(
      syncRequestState(
        { requestedAt: minutesAgo(1), startedAt: minutesAgo(2) },
        NOW
      )
    ).toBe('running')
  })
})

describe('isSyncInFlight', () => {
  it('is true only while requested or running', () => {
    expect(isSyncInFlight('requested')).toBe(true)
    expect(isSyncInFlight('running')).toBe(true)
    expect(isSyncInFlight('idle')).toBe(false)
    expect(isSyncInFlight('stalled')).toBe(false)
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
