import { env } from '@/config/env'
import { finishWhatsAppSync } from '@/infrastructure/db/whatsapp-sync-requests'
import { handleSyncFinish } from '@/infrastructure/inbox/sync-request-handler'

export const runtime = 'nodejs'

/**
 * Lets the Mac reader report how a requested sync ended.
 *
 * @param request - Authenticated request carrying the outcome.
 */
export async function POST(request: Request): Promise<Response> {
  return handleSyncFinish(request, {
    finish: finishWhatsAppSync,
    secret: env.INGEST_SECRET,
  })
}
