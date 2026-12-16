/** Which Groq quota ran out on the last 429. */
export type RateLimitKind = 'day' | 'minute'

/** Latest quota snapshot read from the provider's rate-limit headers. */
export type AiQuotaSnapshot = {
  limitRequests: number | null
  limitTokens: number | null
  remainingRequests: number | null
  remainingTokens: number | null
  requestsResetAt: Date | null
  tokensResetAt: Date | null
}

/** Stored quota state: the snapshot plus the active rate-limit window. */
export type AiQuotaStatus = AiQuotaSnapshot & {
  rateLimitKind: RateLimitKind | null
  rateLimitedUntil: Date | null
  updatedAt: Date
}

/** Rate-limit window recorded after a 429. */
export type AiRateLimit = {
  kind: RateLimitKind
  until: Date
}

/** Port that persists the provider quota after each AI response. */
export interface AiQuotaRecorder {
  record(
    snapshot: AiQuotaSnapshot,
    rateLimit: AiRateLimit | null
  ): Promise<void>
}

/** A retry-after beyond this many seconds means the daily quota ran out. */
export const DAILY_LIMIT_SECONDS = 120

/** Minimal header reader (`Headers` satisfies it). */
export type HeaderReader = { get(name: string): string | null }

const UNIT_MS: Record<string, number> = {
  d: 86_400_000,
  h: 3_600_000,
  m: 60_000,
  ms: 1,
  s: 1000,
}

const DURATION_PATTERN = /(\d+(?:\.\d+)?)(ms|d|h|m|s)/gy

/**
 * Parses a Groq duration such as "2h52m48s", "29.211s", "1m5s" or "450ms".
 *
 * @param value - Header text, possibly missing or malformed.
 * @returns Milliseconds, or null when the text is not a duration.
 */
export function parseGroqDuration(
  value: string | null | undefined
): number | null {
  const text = value?.trim()
  if (!text) return null
  DURATION_PATTERN.lastIndex = 0
  let total = 0
  let consumed = 0
  for (
    let match = DURATION_PATTERN.exec(text);
    match;
    match = DURATION_PATTERN.exec(text)
  ) {
    total += Number(match[1]) * (UNIT_MS[match[2] ?? ''] ?? 0)
    consumed = DURATION_PATTERN.lastIndex
  }
  return consumed === text.length ? Math.round(total) : null
}

/**
 * Reads a non-negative integer header.
 *
 * @param headers - Response headers.
 * @param name - Header name.
 */
function readCount(headers: HeaderReader, name: string): number | null {
  const raw = headers.get(name)?.trim()
  if (!raw || !/^\d+$/.test(raw)) return null
  return Number(raw)
}

/**
 * Reads a reset header as an absolute instant.
 *
 * @param headers - Response headers.
 * @param name - Header name.
 * @param now - Current instant.
 */
function readResetAt(
  headers: HeaderReader,
  name: string,
  now: Date
): Date | null {
  const ms = parseGroqDuration(headers.get(name))
  return ms === null ? null : new Date(now.getTime() + ms)
}

/**
 * Builds a quota snapshot from Groq's `x-ratelimit-*` headers.
 * Missing or malformed headers become null fields.
 *
 * @param headers - Response headers.
 * @param now - Instant the response arrived.
 */
export function parseGroqRateLimitHeaders(
  headers: HeaderReader,
  now: Date
): AiQuotaSnapshot {
  return {
    limitRequests: readCount(headers, 'x-ratelimit-limit-requests'),
    limitTokens: readCount(headers, 'x-ratelimit-limit-tokens'),
    remainingRequests: readCount(headers, 'x-ratelimit-remaining-requests'),
    remainingTokens: readCount(headers, 'x-ratelimit-remaining-tokens'),
    requestsResetAt: readResetAt(headers, 'x-ratelimit-reset-requests', now),
    tokensResetAt: readResetAt(headers, 'x-ratelimit-reset-tokens', now),
  }
}

/**
 * Decides the rate-limit window of a 429 response.
 *
 * The wait is `retry-after`, falling back to the matching reset header. The
 * kind is 'day' when no requests remain or the wait exceeds two minutes.
 *
 * @param snapshot - Quota snapshot of the same response.
 * @param retryAfterSeconds - Parsed `retry-after`, or null.
 * @param now - Current instant.
 */
export function deriveRateLimit(
  snapshot: AiQuotaSnapshot,
  retryAfterSeconds: number | null,
  now: Date
): AiRateLimit | null {
  const isDay =
    snapshot.remainingRequests === 0 ||
    (retryAfterSeconds ?? 0) > DAILY_LIMIT_SECONDS
  const fallback = isDay ? snapshot.requestsResetAt : snapshot.tokensResetAt
  const until =
    retryAfterSeconds === null
      ? fallback
      : new Date(now.getTime() + retryAfterSeconds * 1000)
  return until ? { kind: isDay ? 'day' : 'minute', until } : null
}
