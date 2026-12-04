'use client'

import { addPaymentAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { Label } from '@/components/atoms/label'
import { Select } from '@/components/atoms/select'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import type { OrderFormState } from '@/domain/orders/order'
import {
  PAYMENT_KIND_LABELS,
  PAYMENT_KINDS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@/domain/orders/types'
import { useActionState, useEffect, useRef } from 'react'

type OrderPaymentFormProps = {
  orderId: string
}

/**
 * Records a payment (deposit or balance) on an order.
 *
 * @param props - Order identifier.
 * @param props.orderId - Order that receives the payment.
 */
export function OrderPaymentForm({
  orderId,
}: OrderPaymentFormProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    addPaymentAction,
    {}
  )
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    if (state.success) formRef.current?.reset()
  }, [state])

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-cacao/20 bg-crema/40 p-4"
      ref={formRef}
    >
      <input name="orderId" type="hidden" value={orderId} />
      <p className="font-semibold">Registrar pago</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          className="h-11"
          id="payment-amount"
          inputMode="decimal"
          label="Monto en pesos"
          min={0.01}
          name="amount"
          required
          step="0.01"
          type="number"
        />
        <FormField
          className="h-11"
          id="payment-date"
          label="Fecha (vacío = hoy)"
          name="paidDate"
          type="date"
        />
        <div className="space-y-1.5">
          <Label htmlFor="payment-kind">Tipo</Label>
          <Select
            className="h-11"
            defaultValue="balance"
            id="payment-kind"
            name="kind"
          >
            {PAYMENT_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {PAYMENT_KIND_LABELS[kind]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="payment-method">Método</Label>
          <Select
            className="h-11"
            defaultValue="cash"
            id="payment-method"
            name="method"
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <SubmitButton pendingLabel="Registrando…" variant="outline">
        Registrar pago
      </SubmitButton>
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </form>
  )
}
