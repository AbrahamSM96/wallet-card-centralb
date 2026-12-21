import { env } from '@/config/env'
import { claimWhatsAppSync } from '@/infrastructure/db/whatsapp-sync-requests'
import { handleSyncClaim } from '@/infrastructure/inbox/sync-request-handler'

export const runtime = 'nodejs'

/**
 * Lets the Mac reader claim a sync requested from the panel.
 *
 * @param request - Authenticated request from the reader.
 */
export async function POST(request: Request): Promise<Response> {
  return handleSyncClaim(request, {
    claim: claimWhatsAppSync,
    secret: env.INGEST_SECRET,
  })
}
