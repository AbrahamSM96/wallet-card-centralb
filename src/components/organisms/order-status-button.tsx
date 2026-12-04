'use client'

import { changeOrderStatusAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { SubmitButton } from '@/components/atoms/submit-button'
import type { OrderFormState } from '@/domain/orders/order'
import type { OrderStatus } from '@/domain/orders/types'
import { useActionState, useState } from 'react'

type OrderStatusButtonProps = {
  confirmMessage?: string
  label: string
  orderId: string
  status: OrderStatus
}

/**
 * Moves an order to one allowed status. Irreversible changes ask for an
 * inline confirmation first.
 *
 * @param props - Target status, visible label, and optional confirmation text.
 * @param props.confirmMessage - Question shown before the change, if any.
 * @param props.label - Button label.
 * @param props.orderId - Order to change.
 * @param props.status - Target status.
 */
export function OrderStatusButton({
  confirmMessage,
  label,
  orderId,
  status,
}: OrderStatusButtonProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    changeOrderStatusAction,
    {}
  )
  const [confirming, setConfirming] = useState(false)

  if (confirmMessage && !confirming) {
    return (
      <div className="space-y-2">
        <Button
          className="min-h-11 w-full"
          onClick={() => setConfirming(true)}
          type="button"
          variant="outline"
        >
          {label}
        </Button>
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {confirmMessage ? (
        <p className="text-sm font-semibold text-chocolate">{confirmMessage}</p>
      ) : null}
      <form action={formAction} className="flex flex-wrap gap-2">
        <input name="orderId" type="hidden" value={orderId} />
        <input name="status" type="hidden" value={status} />
        <SubmitButton
          pendingLabel="Actualizando…"
          variant={confirmMessage ? 'default' : 'outline'}
        >
          {label}
        </SubmitButton>
        {confirmMessage ? (
          <Button
            className="min-h-11"
            onClick={() => setConfirming(false)}
            type="button"
            variant="ghost"
          >
            No, volver
          </Button>
        ) : null}
      </form>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </div>
  )
}
