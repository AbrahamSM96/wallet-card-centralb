'use client'

import { dismissDraftAction } from '@/app/(admin)/admin/bandeja/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { SubmitButton } from '@/components/atoms/submit-button'
import type { InboxFormState } from '@/domain/inbox/views'
import { useActionState, useState } from 'react'

type DismissDraftControlProps = {
  draftId: string
}

/**
 * Discards a draft after an inline confirmation (never a browser dialog).
 *
 * @param props - Draft to discard.
 * @param props.draftId - Identifier of the pending draft.
 */
export function DismissDraftControl({
  draftId,
}: DismissDraftControlProps): React.JSX.Element {
  const [confirming, setConfirming] = useState(false)
  const [state, formAction] = useActionState<InboxFormState, FormData>(
    dismissDraftAction,
    {}
  )

  return (
    <div className="w-full sm:w-auto">
      {confirming ? (
        <form
          action={formAction}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-cacao/20 bg-crema/60 p-2"
        >
          <input name="draftId" type="hidden" value={draftId} />
          <p className="px-1 text-sm font-semibold">
            ¿Descartar este borrador?
          </p>
          <SubmitButton pendingLabel="Descartando…" variant="outline">
            Sí, descartar
          </SubmitButton>
          <Button
            className="min-h-10"
            onClick={() => setConfirming(false)}
            type="button"
            variant="ghost"
          >
            Cancelar
          </Button>
        </form>
      ) : (
        <Button
          className="min-h-10"
          onClick={() => setConfirming(true)}
          type="button"
          variant="outline"
        >
          Descartar
        </Button>
      )}
      <div aria-live="polite">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      </div>
    </div>
  )
}
