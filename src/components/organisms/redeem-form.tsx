'use client'

import { redeemRewardAction } from '@/app/(admin)/admin/actions'
import { Alert } from '@/components/atoms/alert'
import { Input } from '@/components/atoms/input'
import { SubmitButton } from '@/components/atoms/submit-button'
import { useActionState } from 'react'

type RedeemFormProps = {
  cardId: string
  customerId: string
  description: string
  enabled: boolean
}

/**
 * Redeems the next earned reward and explains its effect on the stamps.
 *
 * @param props - Current redemption state.
 * @param props.cardId - Card identifier.
 * @param props.customerId - Customer identifier used for targeted refresh.
 * @param props.description - What the next redemption gives.
 * @param props.enabled - Whether a reward is currently earned.
 */
export function RedeemForm({
  cardId,
  customerId,
  description,
  enabled,
}: RedeemFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(redeemRewardAction, {})

  return (
    <form action={formAction} className="space-y-3">
      <Input name="cardId" type="hidden" value={cardId} />
      <Input name="customerId" type="hidden" value={customerId} />
      <p className="text-sm text-cacao">{description}</p>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <SubmitButton
        disabled={!enabled}
        pendingLabel="Canjeando…"
        variant="outline"
      >
        {enabled ? 'Canjear premio' : 'Meta todavía no alcanzada'}
      </SubmitButton>
    </form>
  )
}
