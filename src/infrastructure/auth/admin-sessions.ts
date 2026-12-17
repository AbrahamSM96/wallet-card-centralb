import { SESSION_DURATION_SECONDS } from '@/infrastructure/auth/session'
import { db } from '@/infrastructure/db/client'
import { admins, adminSessions } from '@/infrastructure/db/schema'
import { and, eq, gt, isNull } from 'drizzle-orm'

type NewSession = {
  adminId: string
  ip: string
  userAgent: string | null
}

/**
 * Stores a new admin session and returns its identifier.
 *
 * @param session - Owner and client details.
 */
export async function createAdminSession(session: NewSession): Promise<string> {
  const [row] = await db
    .insert(adminSessions)
    .values({
      adminId: session.adminId,
      expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
      ip: session.ip,
      userAgent: session.userAgent?.slice(0, 512) ?? null,
    })
    .returning({ id: adminSessions.id })
  if (!row) throw new Error('Admin session was not created.')
  return row.id
}

/**
 * Returns the administrator owning an active, unrevoked session.
 *
 * @param sessionId - Session identifier from the token.
 * @param adminId - Administrator identifier from the token.
 */
export async function findActiveSessionAdmin(
  sessionId: string,
  adminId: string
): Promise<typeof admins.$inferSelect | null> {
  const rows = await db
    .select({ admin: admins })
    .from(adminSessions)
    .innerJoin(admins, eq(admins.id, adminSessions.adminId))
    .where(
      and(
        eq(adminSessions.id, sessionId),
        eq(adminSessions.adminId, adminId),
        isNull(adminSessions.revokedAt),
        gt(adminSessions.expiresAt, new Date())
      )
    )
    .limit(1)
  return rows[0]?.admin ?? null
}

/**
 * Revokes one session so its token stops working immediately.
 *
 * @param sessionId - Session identifier from the token.
 */
export async function revokeAdminSession(sessionId: string): Promise<void> {
  await db
    .update(adminSessions)
    .set({ revokedAt: new Date() })
    .where(
      and(eq(adminSessions.id, sessionId), isNull(adminSessions.revokedAt))
    )
}

/**
 * Revokes every active session of one administrator.
 *
 * @param adminId - Administrator whose sessions are revoked.
 */
export async function revokeAllAdminSessions(adminId: string): Promise<void> {
  await db
    .update(adminSessions)
    .set({ revokedAt: new Date() })
    .where(
      and(eq(adminSessions.adminId, adminId), isNull(adminSessions.revokedAt))
    )
}
