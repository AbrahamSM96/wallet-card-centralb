import { timingSafeEqual } from 'node:crypto'

/**
 * Authorizes a request using a constant-time Bearer comparison.
 *
 * @param authorization - Raw Authorization header.
 * @param expectedSecret - Configured secret; when missing nothing is allowed.
 * @returns A 401 response, or null when the request is authorized.
 */
export function authorizeBearer(
  authorization: string | null,
  expectedSecret: string | undefined
): Response | null {
  if (!expectedSecret || !authorization?.startsWith('Bearer ')) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const supplied = Buffer.from(authorization.slice('Bearer '.length))
  const expected = Buffer.from(expectedSecret)
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return null
}
