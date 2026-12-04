'use client'

import { stampOrderAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { SubmitButton } from '@/components/atoms/submit-button'
import type { OrderFormState } from '@/domain/orders/order'
import { useActionState } from 'react'

type OrderStampButtonProps = {
  orderId: string
}

/**
 * Adds the manual stamp for a delivered order to the customer's card.
 *
 * @param props - Order to stamp.
 * @param props.orderId - Order identifier.
 */
export function OrderStampButton({
  orderId,
}: OrderStampButtonProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    stampOrderAction,
    {}
  )

  return (
    <div className="space-y-2">
      <form action={formAction}>
        <input name="orderId" type="hidden" value={orderId} />
        <SubmitButton pendingLabel="Sellando…">Sellar</SubmitButton>
      </form>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </div>
  )
}
