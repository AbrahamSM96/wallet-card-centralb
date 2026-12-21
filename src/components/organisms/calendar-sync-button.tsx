'use client'

import { syncCalendarAction } from '@/app/(admin)/admin/calendario/actions'
import { Alert } from '@/components/atoms/alert'
import { SubmitButton } from '@/components/atoms/submit-button'
import { PendingHint } from '@/components/molecules/pending-hint'
import type { OrderFormState } from '@/domain/orders/order'
import { useActionState } from 'react'

/** Pushes every pending order to Google Calendar and reports the result. */
export function CalendarSyncButton(): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    syncCalendarAction,
    {}
  )

  return (
    <div className="space-y-2">
      <form action={formAction}>
        <SubmitButton pendingLabel="Sincronizando…" variant="outline">
          Sincronizar todo
        </SubmitButton>
        <PendingHint>
          Enviando los pedidos a Google Calendar. Puede tardar unos segundos.
        </PendingHint>
      </form>
      <div aria-live="polite">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      </div>
    </div>
  )
}
