/**
 * Returns the client address set by the hosting edge.
 *
 * Vercel overwrites `x-real-ip`, so clients cannot spoof it. The first
 * `x-forwarded-for` entry is client-controlled on most proxies and is never
 * trusted here.
 *
 * @param headers - Incoming request headers.
 */
export function clientAddress(headers: Headers): string {
  return headers.get('x-real-ip')?.trim() || 'unknown'
}
