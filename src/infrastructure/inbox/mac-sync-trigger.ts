import { env } from '@/config/env'

/** How long the button waits for the Mac to answer. */
const MAC_TIMEOUT_MS = 8000

export type MacSyncTrigger = 'started' | 'busy' | 'unavailable'

/**
 * Asks the Mac (`bun run wa:serve`, behind the tunnel) to start a sync.
 *
 * @returns `started`, `busy` when a run is already going, or `unavailable`
 * when the Mac is off, asleep, or not configured.
 */
export async function triggerMacSync(): Promise<MacSyncTrigger> {
  if (!env.WA_MAC_URL || !env.WA_MAC_SECRET) return 'unavailable'
  try {
    const response = await fetch(`${env.WA_MAC_URL.replace(/\/+$/, '')}/sync`, {
      // Its own secret, so a leaked INGEST_SECRET cannot reach the Mac.
      headers: { Authorization: `Bearer ${env.WA_MAC_SECRET}` },
      method: 'POST',
      signal: AbortSignal.timeout(MAC_TIMEOUT_MS),
    })
    if (response.status === 409) return 'busy'
    return response.ok ? 'started' : 'unavailable'
  } catch {
    return 'unavailable'
  }
}
