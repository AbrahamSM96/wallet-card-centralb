import { findActiveSessionAdmin } from '@/infrastructure/auth/admin-sessions'
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from '@/infrastructure/auth/session'
import type { admins } from '@/infrastructure/db/schema'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

/**
 * Requires a valid, unrevoked session backed by an existing administrator.
 *
 * @returns The authenticated administrator.
 */
export async function requireAdmin(): Promise<typeof admins.$inferSelect> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
  const session = token ? await verifySessionToken(token) : null

  if (!session) redirect('/admin/login')

  const admin = await findActiveSessionAdmin(session.sessionId, session.adminId)

  if (!admin) redirect('/admin/login')

  return admin
}
