import { env } from '@/config/env'
import { recordWhatsAppSyncRun } from '@/infrastructure/db/whatsapp-sync-runs'
import { handleSyncFinish } from '@/infrastructure/inbox/sync-run-handler'

export const runtime = 'nodejs'

/**
 * Lets the Mac reader report how each run ended.
 *
 * @param request - Authenticated request carrying the outcome.
 */
export async function POST(request: Request): Promise<Response> {
  return handleSyncFinish(request, {
    record: recordWhatsAppSyncRun,
    secret: env.INGEST_SECRET,
  })
}
