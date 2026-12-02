export const CLAIM_DURATION_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Returns the standard public claim expiration.
 *
 * @param now - Base timestamp used to calculate expiration.
 */
export function claimExpiration(now = Date.now()): Date {
  return new Date(now + CLAIM_DURATION_MS)
}
