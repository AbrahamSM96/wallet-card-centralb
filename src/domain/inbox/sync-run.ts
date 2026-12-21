import { z } from 'zod'

/**
 * Minutes between automatic syncs. Keep in sync with `StartInterval` in
 * `scripts/launchd/com.centralbrownies.wa-sync.plist` (14400 s).
 */
export const WHATSAPP_SYNC_INTERVAL_MINUTES = 240

/** Extra minutes past the expected run before the panel warns. */
export const SYNC_OVERDUE_GRACE_MINUTES = 15

/** Longest reader error stored for the panel. */
export const SYNC_ERROR_MAX_LENGTH = 500

const MINUTE_MS = 60_000

/** Body the Mac reader sends after every run, with or without new messages. */
export const syncFinishSchema = z.object({
  accepted: z.number().int().min(0),
  error: z.string().trim().max(SYNC_ERROR_MAX_LENGTH).nullable(),
})

export type SyncFinish = z.infer<typeof syncFinishSchema>

/**
 * When the next automatic sync is expected.
 *
 * @param lastSyncAt - End of the last reported run.
 */
export function nextWhatsAppSyncAt(lastSyncAt: Date): Date {
  return new Date(
    lastSyncAt.getTime() + WHATSAPP_SYNC_INTERVAL_MINUTES * MINUTE_MS
  )
}

/**
 * Whether the expected sync is late enough to suspect the Mac is off.
 *
 * @param nextSyncAt - Expected run from `nextWhatsAppSyncAt`.
 * @param now - Current instant.
 */
export function isWhatsAppSyncOverdue(nextSyncAt: Date, now: Date): boolean {
  return (
    now.getTime() - nextSyncAt.getTime() >
    SYNC_OVERDUE_GRACE_MINUTES * MINUTE_MS
  )
}
