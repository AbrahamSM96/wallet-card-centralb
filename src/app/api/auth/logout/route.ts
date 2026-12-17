import { revokeAdminSession } from '@/infrastructure/auth/admin-sessions'
import { recordAuthEvent } from '@/infrastructure/auth/auth-events'
import { clientAddress } from '@/infrastructure/auth/client-address'
import { isSameOrigin } from '@/infrastructure/auth/same-origin'
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/infrastructure/auth/session'
import { db } from '@/infrastructure/db/client'
import { admins } from '@/infrastructure/db/schema'
import { eq } from 'drizzle-orm'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'

/**
 * Revokes the admin session server-side and redirects to login.
 *
 * @param request - Request whose origin is used for the redirect.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const response = NextResponse.redirect(
    new URL('/admin/login', request.url),
    303
  )

  // A cross-site logout is harmless but annoying, so ignore it entirely.
  if (!isSameOrigin(request)) return response

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value
  const session = token ? await verifySessionToken(token) : null

  if (session) {
    await revokeAdminSession(session.sessionId)
    const admin = await db.query.admins.findFirst({
      columns: { email: true },
      where: eq(admins.id, session.adminId),
    })
    if (admin) {
      await recordAuthEvent({
        adminId: session.adminId,
        email: admin.email,
        ip: clientAddress(request.headers),
        kind: 'logout',
        userAgent: request.headers.get('user-agent'),
      })
    }
  }

  response.cookies.delete(SESSION_COOKIE_NAME)
  return response
}
