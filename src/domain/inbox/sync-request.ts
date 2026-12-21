import { z } from 'zod'

/** Minutes a request may wait for the Mac before the panel gives up on it. */
export const SYNC_REQUEST_TIMEOUT_MINUTES = 3

/** Minutes a claimed sync may run before the panel treats it as stuck. */
export const SYNC_RUN_TIMEOUT_MINUTES = 15

/** Longest reader error stored for the panel. */
export const SYNC_ERROR_MAX_LENGTH = 500

const MINUTE_MS = 60_000

/**
 * Where an on-demand sync stands:
 * - `idle`: nothing pending, the button is available.
 * - `requested`: waiting for the Mac to pick the request up.
 * - `running`: the Mac claimed the request and is sending messages.
 * - `stalled`: the Mac did not pick it up or did not finish in time.
 */
export type SyncRequestState = 'idle' | 'requested' | 'running' | 'stalled'

/**
 * Derives the on-demand sync state from the stored timestamps.
 *
 * @param sync - Request and start timestamps, or null when never synced.
 * @param sync.requestedAt - Pending request not yet claimed.
 * @param sync.startedAt - Claimed sync still running.
 * @param now - Current instant.
 */
export function syncRequestState(
  sync: { requestedAt: Date | null; startedAt: Date | null } | null,
  now: Date
): SyncRequestState {
  if (sync?.startedAt) {
    return minutesSince(sync.startedAt, now) > SYNC_RUN_TIMEOUT_MINUTES
      ? 'stalled'
      : 'running'
  }
  if (sync?.requestedAt) {
    return minutesSince(sync.requestedAt, now) > SYNC_REQUEST_TIMEOUT_MINUTES
      ? 'stalled'
      : 'requested'
  }
  return 'idle'
}

/**
 * Whether a state still has work in flight, so the panel should refresh.
 *
 * @param state - Current on-demand sync state.
 */
export function isSyncInFlight(state: SyncRequestState): boolean {
  return state === 'requested' || state === 'running'
}

/** Body the Mac reader sends when a requested sync ends. */
export const syncFinishSchema = z.object({
  accepted: z.number().int().min(0),
  error: z.string().trim().max(SYNC_ERROR_MAX_LENGTH).nullable(),
})

export type SyncFinish = z.infer<typeof syncFinishSchema>

/**
 * Minutes elapsed between two instants.
 *
 * @param from - Earlier instant.
 * @param now - Current instant.
 */
function minutesSince(from: Date, now: Date): number {
  return (now.getTime() - from.getTime()) / MINUTE_MS
}
