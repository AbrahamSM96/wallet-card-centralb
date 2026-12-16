import { describe, expect, it } from 'vitest'

import {
  deriveRateLimit,
  parseGroqDuration,
  parseGroqRateLimitHeaders,
} from './ai-quota'

const NOW = new Date('2026-12-15T18:00:00.000Z')

const headers = (
  values: Record<string, string>
): { get: (name: string) => string | null } => ({
  get: (name) => values[name] ?? null,
})

describe('parseGroqDuration', () => {
  it('parses compound, fractional and millisecond durations', () => {
    expect(parseGroqDuration('2h52m48s')).toBe(10_368_000)
    expect(parseGroqDuration('29.211s')).toBe(29_211)
    expect(parseGroqDuration('1m5s')).toBe(65_000)
    expect(parseGroqDuration('450ms')).toBe(450)
  })

  it('returns null for missing or garbage text', () => {
    expect(parseGroqDuration(null)).toBeNull()
    expect(parseGroqDuration('')).toBeNull()
    expect(parseGroqDuration('soon')).toBeNull()
    expect(parseGroqDuration('5s later')).toBeNull()
  })
})

describe('parseGroqRateLimitHeaders', () => {
  it('reads counts and computes reset instants from now', () => {
    const snapshot = parseGroqRateLimitHeaders(
      headers({
        'x-ratelimit-limit-requests': '100',
        'x-ratelimit-limit-tokens': '8000',
        'x-ratelimit-remaining-requests': '88',
        'x-ratelimit-remaining-tokens': '4587',
        'x-ratelimit-reset-requests': '2h52m48s',
        'x-ratelimit-reset-tokens': '29.211s',
      }),
      NOW
    )
    expect(snapshot.limitRequests).toBe(100)
    expect(snapshot.remainingRequests).toBe(88)
    expect(snapshot.limitTokens).toBe(8000)
    expect(snapshot.remainingTokens).toBe(4587)
    expect(snapshot.requestsResetAt).toEqual(
      new Date(NOW.getTime() + 10_368_000)
    )
    expect(snapshot.tokensResetAt).toEqual(new Date(NOW.getTime() + 29_211))
  })

  it('tolerates missing and garbage headers', () => {
    const snapshot = parseGroqRateLimitHeaders(
      headers({ 'x-ratelimit-limit-requests': 'many' }),
      NOW
    )
    expect(snapshot).toEqual({
      limitRequests: null,
      limitTokens: null,
      remainingRequests: null,
      remainingTokens: null,
      requestsResetAt: null,
      tokensResetAt: null,
    })
  })
})

describe('deriveRateLimit', () => {
  const empty = parseGroqRateLimitHeaders(headers({}), NOW)

  it('is a minute limit for a short retry-after', () => {
    expect(
      deriveRateLimit({ ...empty, remainingRequests: 50 }, 30, NOW)
    ).toEqual({ kind: 'minute', until: new Date(NOW.getTime() + 30_000) })
  })

  it('is a day limit when no requests remain or the wait is long', () => {
    expect(
      deriveRateLimit({ ...empty, remainingRequests: 0 }, 30, NOW)?.kind
    ).toBe('day')
    expect(deriveRateLimit(empty, 600, NOW)?.kind).toBe('day')
  })

  it('falls back to the reset headers without retry-after', () => {
    const snapshot = parseGroqRateLimitHeaders(
      headers({
        'x-ratelimit-remaining-requests': '0',
        'x-ratelimit-reset-requests': '1h',
        'x-ratelimit-reset-tokens': '20s',
      }),
      NOW
    )
    expect(deriveRateLimit(snapshot, null, NOW)).toEqual({
      kind: 'day',
      until: new Date(NOW.getTime() + 3_600_000),
    })
    expect(
      deriveRateLimit({ ...snapshot, remainingRequests: 5 }, null, NOW)
    ).toEqual({ kind: 'minute', until: new Date(NOW.getTime() + 20_000) })
  })

  it('returns null when no wait is known', () => {
    expect(deriveRateLimit(empty, null, NOW)).toBeNull()
  })
})
