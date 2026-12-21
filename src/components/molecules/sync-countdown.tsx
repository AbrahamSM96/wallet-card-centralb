'use client'

import { formatSyncCountdown } from '@/lib/inbox-format'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

/** Countdown tick; seconds only show in the last minute. */
const TICK_MS = 1000

/** Once the run is due, re-read the status this often to pick it up. */
const DUE_REFRESH_MS = 60_000

type SyncCountdownProps = {
  nextSyncAt: Date
  /** Server instant, so the first client render matches the HTML. */
  now: Date
}

/**
 * Live countdown to the next automatic WhatsApp sync. When the run is due,
 * the page refreshes every minute until the new run shows up.
 *
 * @param props - Expected next run and the server instant.
 * @param props.nextSyncAt - Expected next automatic run.
 * @param props.now - Server instant used for the first render.
 */
export function SyncCountdown({
  nextSyncAt,
  now,
}: SyncCountdownProps): React.JSX.Element {
  const router = useRouter()
  const [current, setCurrent] = useState(now)
  const due = current.getTime() >= nextSyncAt.getTime()

  useEffect(() => {
    const timer = setInterval((): void => setCurrent(new Date()), TICK_MS)
    return (): void => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!due) return
    const timer = setInterval((): void => router.refresh(), DUE_REFRESH_MS)
    return (): void => clearInterval(timer)
  }, [due, router])

  return (
    <p className="mt-1 text-cacao tabular-nums">
      {formatSyncCountdown(nextSyncAt, current)}
    </p>
  )
}
