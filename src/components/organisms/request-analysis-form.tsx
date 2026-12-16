'use client'

import { requestAnalysisAction } from '@/app/(admin)/admin/bandeja/actions'
import { Alert } from '@/components/atoms/alert'
import { SubmitButton } from '@/components/atoms/submit-button'
import { PendingHint } from '@/components/molecules/pending-hint'
import type { InboxFormState } from '@/domain/inbox/views'
import { useActionState } from 'react'

type RequestAnalysisFormProps = {
  aiConfigured: boolean
  conversationId: string
}

/**
 * Asks the server to analyze one conversation now, skipping the calm rule.
 *
 * @param props - Conversation and whether the AI is configured.
 * @param props.aiConfigured - False disables the button with a hint.
 * @param props.conversationId - Conversation to analyze.
 */
export function RequestAnalysisForm({
  aiConfigured,
  conversationId,
}: RequestAnalysisFormProps): React.JSX.Element {
  const [state, formAction] = useActionState<InboxFormState, FormData>(
    requestAnalysisAction,
    {}
  )

  return (
    <div className="space-y-3">
      <form action={formAction}>
        <input name="conversationId" type="hidden" value={conversationId} />
        <SubmitButton
          disabled={!aiConfigured}
          pendingLabel="Analizando con IA…"
          variant="outline"
        >
          Analizar ahora
        </SubmitButton>
        <PendingHint>
          Leyendo la conversación con la IA. Suele tardar entre 5 y 20 segundos.
        </PendingHint>
      </form>
      {aiConfigured ? null : (
        <p className="text-sm text-cacao">
          La IA no está configurada, así que no se puede analizar.
        </p>
      )}
      <div aria-live="polite">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      </div>
    </div>
  )
}
