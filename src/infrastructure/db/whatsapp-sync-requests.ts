import type { SyncFinish } from '@/domain/inbox/sync-request'
import { db } from '@/infrastructure/db/client'
import { integrationStatus } from '@/infrastructure/db/schema'
import { and, eq, isNotNull } from 'drizzle-orm'

const KEY = 'whatsapp_sync'

/**
 * Records a panel request for the Mac reader to sync WhatsApp.
 *
 * @param now - Request instant.
 */
export async function requestWhatsAppSync(now: Date): Promise<void> {
  await db
    .insert(integrationStatus)
    .values({ key: KEY, syncRequestedAt: now })
    .onConflictDoUpdate({
      set: { syncRequestedAt: now },
      target: integrationStatus.key,
    })
}

/** Drops a request the Mac never received, so the panel is not stuck. */
export async function cancelWhatsAppSyncRequest(): Promise<void> {
  await db
    .update(integrationStatus)
    .set({ syncRequestedAt: null })
    .where(eq(integrationStatus.key, KEY))
}

/**
 * Claims the pending request atomically, so two reader runs never both
 * sync it.
 *
 * @param now - Claim instant, stored as the start of the run.
 * @returns True when a request was pending and is now claimed.
 */
export async function claimWhatsAppSync(now: Date): Promise<boolean> {
  const rows = await db
    .update(integrationStatus)
    .set({ syncRequestedAt: null, syncStartedAt: now })
    .where(
      and(
        eq(integrationStatus.key, KEY),
        isNotNull(integrationStatus.syncRequestedAt)
      )
    )
    .returning({ key: integrationStatus.key })
  return rows.length > 0
}

/**
 * Closes a claimed run with its outcome, including runs with no new
 * messages that never reached the ingest endpoint.
 *
 * @param at - Finish instant.
 * @param outcome - Reader outcome.
 * @param outcome.accepted - New messages the server accepted.
 * @param outcome.error - Reader error, or null on success.
 */
export async function finishWhatsAppSync(
  at: Date,
  { accepted, error }: SyncFinish
): Promise<void> {
  await db
    .update(integrationStatus)
    .set({
      lastError: error,
      lastSyncAt: at,
      lastSyncCount: accepted,
      syncStartedAt: null,
    })
    .where(eq(integrationStatus.key, KEY))
}
