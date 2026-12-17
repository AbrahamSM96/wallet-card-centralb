'use client'

import { linkOrderCustomerAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { SubmitButton } from '@/components/atoms/submit-button'
import type { OrderFormState } from '@/domain/orders/order'
import { useActionState } from 'react'

type OrderLinkCustomerButtonProps = {
  orderId: string
}

/**
 * Links the order to a customer by its phone, creating a draft one if needed.
 *
 * @param props - Order to link.
 * @param props.orderId - Order identifier.
 */
export function OrderLinkCustomerButton({
  orderId,
}: OrderLinkCustomerButtonProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    linkOrderCustomerAction,
    {}
  )

  return (
    <div className="space-y-2">
      <form action={formAction}>
        <input name="orderId" type="hidden" value={orderId} />
        <SubmitButton pendingLabel="Ligando…">
          Crear o ligar cliente
        </SubmitButton>
      </form>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </div>
  )
}
