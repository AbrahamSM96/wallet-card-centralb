import type {
  AuthEventKind,
  RecentLoginFailures,
} from '@/domain/auth/login-policy'
import { LOGIN_FAILURE_WINDOW_MS } from '@/domain/auth/login-policy'
import { db } from '@/infrastructure/db/client'
import { authEvents } from '@/infrastructure/db/schema'
import { and, count, eq, gt, or, sql } from 'drizzle-orm'

type AuthEventInput = {
  adminId?: string
  email: string
  ip: string
  kind: AuthEventKind
  userAgent: string | null
}

/**
 * Counts failed logins for an account and an address in the current window.
 *
 * @param email - Normalized account email.
 * @param ip - Trusted client address.
 * @param now - Current time.
 */
export async function countRecentLoginFailures(
  email: string,
  ip: string,
  now = new Date()
): Promise<RecentLoginFailures> {
  const since = new Date(now.getTime() - LOGIN_FAILURE_WINDOW_MS)
  const rows = await db
    .select({
      account: count(sql`CASE WHEN ${authEvents.email} = ${email} THEN 1 END`),
      ip: count(sql`CASE WHEN ${authEvents.ip} = ${ip} THEN 1 END`),
    })
    .from(authEvents)
    .where(
      and(
        eq(authEvents.kind, 'login_failure'),
        gt(authEvents.createdAt, since),
        or(eq(authEvents.email, email), eq(authEvents.ip, ip))
      )
    )
  return rows[0] ?? { account: 0, ip: 0 }
}

/**
 * Appends one entry to the authentication audit trail.
 *
 * @param event - Event details.
 */
export async function recordAuthEvent(event: AuthEventInput): Promise<void> {
  await db.insert(authEvents).values({
    adminId: event.adminId,
    email: event.email,
    ip: event.ip,
    kind: event.kind,
    userAgent: event.userAgent?.slice(0, 512) ?? null,
  })
}
