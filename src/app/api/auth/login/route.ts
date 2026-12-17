import { isLoginBlocked } from '@/domain/auth/login-policy'
import { createAdminSession } from '@/infrastructure/auth/admin-sessions'
import {
  countRecentLoginFailures,
  recordAuthEvent,
} from '@/infrastructure/auth/auth-events'
import { clientAddress } from '@/infrastructure/auth/client-address'
import { isSameOrigin } from '@/infrastructure/auth/same-origin'
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_DURATION_SECONDS,
} from '@/infrastructure/auth/session'
import { db } from '@/infrastructure/db/client'
import { admins } from '@/infrastructure/db/schema'
import { verify } from '@node-rs/argon2'
import { eq } from 'drizzle-orm'
import type { NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { z } from 'zod'

const credentialsSchema = z.object({
  email: z.email().max(254),
  // Bounds argon2 work so oversized bodies cannot exhaust CPU.
  password: z.string().min(1).max(256),
})

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$XWUyQOHdHokLknLATKOupQ$EiS7A5Eo9t62Q1SYgzR/y5hncPiD1VPy7PqysAp/UDs'

type LoginErrorCode = 'invalid' | 'rate_limited'

/**
 * Authenticates an administrator and creates a revocable cookie session.
 *
 * @param request - Incoming credential form request.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isSameOrigin(request)) return loginFailure(request)

  const formData = await request.formData()
  const credentials = credentialsSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })

  if (!credentials.success) return loginFailure(request)

  const email = credentials.data.email.trim().toLowerCase()
  const ip = clientAddress(request.headers)
  const userAgent = request.headers.get('user-agent')

  if (isLoginBlocked(await countRecentLoginFailures(email, ip))) {
    await recordAuthEvent({ email, ip, kind: 'login_blocked', userAgent })
    return loginFailure(request, 'rate_limited')
  }

  const admin = await db.query.admins.findFirst({
    where: eq(admins.email, email),
  })
  const validPassword = await verify(
    admin?.passwordHash ?? DUMMY_PASSWORD_HASH,
    credentials.data.password
  )

  if (!admin || !validPassword) {
    await recordAuthEvent({
      adminId: admin?.id,
      email,
      ip,
      kind: 'login_failure',
      userAgent,
    })
    return loginFailure(request)
  }

  const sessionId = await createAdminSession({
    adminId: admin.id,
    ip,
    userAgent,
  })
  await recordAuthEvent({
    adminId: admin.id,
    email,
    ip,
    kind: 'login_success',
    userAgent,
  })

  const response = NextResponse.redirect(new URL('/admin', request.url), 303)
  response.cookies.set({
    httpOnly: true,
    maxAge: SESSION_DURATION_SECONDS,
    name: SESSION_COOKIE_NAME,
    path: '/',
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    value: await createSessionToken({ adminId: admin.id, sessionId }),
  })
  return response
}

/**
 * Redirects back to login with a generic, URL-safe error.
 *
 * @param request - Request whose origin is used for the redirect.
 * @param code - Stable error code interpreted by the login page.
 */
function loginFailure(
  request: NextRequest,
  code: LoginErrorCode = 'invalid'
): NextResponse {
  const loginUrl = new URL('/admin/login', request.url)
  loginUrl.searchParams.set('error', code)
  return NextResponse.redirect(loginUrl, 303)
}
