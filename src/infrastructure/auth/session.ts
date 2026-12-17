import { env } from '@/config/env'
import { jwtVerify, SignJWT } from 'jose'

// The `__Host-` prefix forces Secure, Path=/ and no Domain, so subdomains and
// plain-HTTP responses cannot plant or overwrite the cookie. Browsers reject
// it over http://localhost in Safari, hence the development fallback.
export const SESSION_COOKIE_NAME =
  env.NODE_ENV === 'production'
    ? '__Host-central-brownies-session'
    : 'central-brownies-session'
export const SESSION_DURATION_SECONDS = 60 * 60 * 8

type SessionPayload = {
  adminId: string
  sessionId: string
}

const sessionSecret = new TextEncoder().encode(env.SESSION_SECRET)

/**
 * Creates a signed, short-lived admin session token.
 *
 * @param session - Identifiers of the stored session.
 */
export async function createSessionToken(
  session: SessionPayload
): Promise<string> {
  return new SignJWT({ adminId: session.adminId })
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .setIssuedAt()
    .setJti(session.sessionId)
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(session.adminId)
    .sign(sessionSecret)
}

/**
 * Returns the signed session payload, or null for an invalid token.
 *
 * A valid signature does not prove the session is still active; callers that
 * grant access must also check revocation with `requireAdmin`.
 *
 * @param token - Encoded session token received from the cookie.
 */
export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret, {
      algorithms: ['HS256'],
    })
    const { adminId, jti: sessionId } = payload

    return typeof adminId === 'string' && typeof sessionId === 'string'
      ? { adminId, sessionId }
      : null
  } catch {
    return null
  }
}
