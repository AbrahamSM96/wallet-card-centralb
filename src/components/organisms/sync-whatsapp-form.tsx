'use client'

import { requestWhatsAppSyncAction } from '@/app/(admin)/admin/bandeja/actions'
import { Alert } from '@/components/atoms/alert'
import { SubmitButton } from '@/components/atoms/submit-button'
import {
  isSyncInFlight,
  type SyncRequestState,
} from '@/domain/inbox/sync-request'
import type { InboxFormState } from '@/domain/inbox/views'
import { useRouter } from 'next/navigation'
import { useActionState, useEffect } from 'react'

/** How often the panel re-reads the status while the Mac works. */
const REFRESH_MS = 5000

const BUTTON_LABELS: Record<SyncRequestState, string> = {
  idle: 'Sincronizar WhatsApp',
  requested: 'Esperando a la Mac…',
  running: 'Sincronizando…',
  stalled: 'Reintentar sincronización',
}

const HINTS: Partial<Record<SyncRequestState, string>> = {
  requested: 'La Mac recibió la solicitud y está por empezar.',
  running: 'La Mac está enviando los mensajes nuevos.',
  stalled:
    'La sincronización no terminó. Revisa el log de la Mac y vuelve a intentar.',
}

type SyncWhatsAppFormProps = {
  state: SyncRequestState
}

/**
 * Asks the Mac reader to sync WhatsApp now and follows the run until it
 * ends, refreshing the page while the Mac works.
 *
 * @param props - Current on-demand sync state.
 * @param props.state - Derived from the stored request timestamps.
 */
export function SyncWhatsAppForm({
  state,
}: SyncWhatsAppFormProps): React.JSX.Element {
  const router = useRouter()
  const [result, formAction] = useActionState<InboxFormState>(
    requestWhatsAppSyncAction,
    {}
  )
  const inFlight = isSyncInFlight(state)

  useEffect(() => {
    if (!inFlight) return
    const timer = setInterval((): void => router.refresh(), REFRESH_MS)
    return (): void => clearInterval(timer)
  }, [inFlight, router])

  const hint = HINTS[state]
  return (
    <div className="space-y-2">
      <form action={formAction}>
        <SubmitButton
          disabled={inFlight}
          pendingLabel="Enviando solicitud…"
          variant="outline"
        >
          {BUTTON_LABELS[state]}
        </SubmitButton>
      </form>
      <div aria-live="polite" className="space-y-2">
        {hint ? <p className="text-sm text-cacao">{hint}</p> : null}
        {result.error ? <Alert tone="error">{result.error}</Alert> : null}
      </div>
    </div>
  )
}
