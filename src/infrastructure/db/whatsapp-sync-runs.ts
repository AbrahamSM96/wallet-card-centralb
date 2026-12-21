import type { SyncFinish } from '@/domain/inbox/sync-run'
import { db } from '@/infrastructure/db/client'
import { integrationStatus } from '@/infrastructure/db/schema'

/**
 * Records the end of a Mac reader run, including runs with no new messages
 * that never reached the ingest endpoint, so the panel countdown starts
 * from the real last run.
 *
 * @param at - Finish instant.
 * @param outcome - Reader outcome.
 * @param outcome.accepted - New messages the server accepted.
 * @param outcome.error - Reader error, or null on success.
 */
export async function recordWhatsAppSyncRun(
  at: Date,
  { accepted, error }: SyncFinish
): Promise<void> {
  const status = { lastError: error, lastSyncAt: at, lastSyncCount: accepted }
  await db
    .insert(integrationStatus)
    .values({ key: 'whatsapp_sync', ...status })
    .onConflictDoUpdate({ set: status, target: integrationStatus.key })
}
