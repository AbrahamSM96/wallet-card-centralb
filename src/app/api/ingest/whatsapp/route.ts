import { env } from '@/config/env'
import type { IngestRequest, IngestResult } from '@/domain/inbox/ingest'
import { inboxService } from '@/infrastructure/inbox-service'
import { handleIngestRequest } from '@/infrastructure/inbox/ingest-handler'
import { scheduleAfterResponse } from '@/infrastructure/next-after-scheduler'

export const runtime = 'nodejs'
export const maxDuration = 120

/** Runs the AI analysis pass over settled conversations. */
function analyzeInbox(): Promise<unknown> {
  return inboxService.analyzePending()
}

/**
 * Stores a validated batch.
 *
 * @param batch - Validated ingest request.
 */
function ingestBatch(batch: IngestRequest): Promise<IngestResult> {
  return inboxService.ingest(batch)
}

/**
 * Receives a batch of WhatsApp messages from the Mac reader.
 *
 * @param request - Authenticated request carrying the batch.
 */
export async function POST(request: Request): Promise<Response> {
  return handleIngestRequest(request, {
    analyze: analyzeInbox,
    ingest: ingestBatch,
    schedule: scheduleAfterResponse,
    secret: env.INGEST_SECRET,
  })
}
