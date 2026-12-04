'use client'

import { updateOrderNotesAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { SubmitButton } from '@/components/atoms/submit-button'
import { TextAreaField } from '@/components/molecules/text-area-field'
import type { OrderFormState } from '@/domain/orders/order'
import { useActionState } from 'react'

type OrderNotesFormProps = {
  notes: string
  orderId: string
}

/**
 * Edits the order notes. Notes can change in any status.
 *
 * @param props - Current notes and the order identifier.
 * @param props.notes - Notes currently saved.
 * @param props.orderId - Order identifier.
 */
export function OrderNotesForm({
  notes,
  orderId,
}: OrderNotesFormProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    updateOrderNotesAction,
    {}
  )

  return (
    <form action={formAction} className="space-y-3">
      <input name="orderId" type="hidden" value={orderId} />
      <TextAreaField
        defaultValue={notes}
        id="order-notes"
        label="Notas del pedido"
        maxLength={2000}
        name="notes"
        rows={3}
      />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton pendingLabel="Guardando…" variant="outline">
          Guardar notas
        </SubmitButton>
      </div>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </form>
  )
}
