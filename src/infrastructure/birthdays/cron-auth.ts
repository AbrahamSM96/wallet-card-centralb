import { authorizeBearer } from '@/infrastructure/bearer-auth'

/**
 * Authorizes Vercel Cron using a constant-time Bearer comparison.
 *
 * @param authorization - Raw Authorization header.
 * @param expectedSecret - Configured cron secret.
 */
export function authorizeCronRequest(
  authorization: string | null,
  expectedSecret: string | undefined
): Response | null {
  return authorizeBearer(authorization, expectedSecret)
}
