import { z } from 'zod'

/**
 * Hours between automatic syncs. The Mac runs at every multiple of this hour
 * in Mexico City time (0, 4, 8, 12, 16, 20); keep in sync with
 * `StartCalendarInterval` in
 * `scripts/launchd/com.centralbrownies.wa-sync.plist`.
 */
export const WHATSAPP_SYNC_EVERY_HOURS = 4

const SYNC_TIME_ZONE = 'America/Mexico_City'

const syncClockFormat = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  hourCycle: 'h23',
  minute: 'numeric',
  second: 'numeric',
  timeZone: SYNC_TIME_ZONE,
})

/** Extra minutes past the expected run before the panel warns. */
export const SYNC_OVERDUE_GRACE_MINUTES = 15

/** Longest reader error stored for the panel. */
export const SYNC_ERROR_MAX_LENGTH = 500

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS

/** Body the Mac reader sends after every run, with or without new messages. */
export const syncFinishSchema = z.object({
  accepted: z.number().int().min(0),
  error: z.string().trim().max(SYNC_ERROR_MAX_LENGTH).nullable(),
})

export type SyncFinish = z.infer<typeof syncFinishSchema>

/**
 * Numeric value of one wall-clock part in the sync time zone.
 *
 * @param parts - Output of `syncClockFormat.formatToParts`.
 * @param type - Part to read.
 */
function clockPart(
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes
): number {
  return Number(parts.find((item) => item.type === type)?.value ?? 0)
}

/**
 * When the next automatic sync is expected: the first scheduled clock hour
 * after the last run.
 *
 * @param lastSyncAt - End of the last reported run.
 */
export function nextWhatsAppSyncAt(lastSyncAt: Date): Date {
  const parts = syncClockFormat.formatToParts(lastSyncAt)
  const intoSlotMs =
    (clockPart(parts, 'hour') % WHATSAPP_SYNC_EVERY_HOURS) * HOUR_MS +
    clockPart(parts, 'minute') * MINUTE_MS +
    clockPart(parts, 'second') * SECOND_MS +
    lastSyncAt.getMilliseconds()
  return new Date(
    lastSyncAt.getTime() + WHATSAPP_SYNC_EVERY_HOURS * HOUR_MS - intoSlotMs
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
