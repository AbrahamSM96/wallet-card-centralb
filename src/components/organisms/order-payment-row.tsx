'use client'

import { deletePaymentAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { SubmitButton } from '@/components/atoms/submit-button'
import type { OrderFormState } from '@/domain/orders/order'
import {
  type OrderPayment,
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@/domain/orders/types'
import { formatPesos } from '@/lib/money'
import { formatMexicoDate } from '@/lib/order-dates'
import { useActionState, useState } from 'react'

type OrderPaymentRowProps = {
  canDelete: boolean
  orderId: string
  payment: OrderPayment
}

/**
 * One recorded payment, with an inline confirmation before deleting it.
 *
 * @param props - Payment, order identifier, and whether deletion is allowed.
 * @param props.canDelete - Whether the order still allows deleting payments.
 * @param props.orderId - Order identifier.
 * @param props.payment - Payment to show.
 */
export function OrderPaymentRow({
  canDelete,
  orderId,
  payment,
}: OrderPaymentRowProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    deletePaymentAction,
    {}
  )
  const [confirming, setConfirming] = useState(false)

  return (
    <li className="space-y-2 border-b border-cacao/15 py-3 last:border-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold tabular-nums">
            {formatPesos(payment.amountCents)}
          </p>
          <p className="text-xs text-cacao">
            {PAYMENT_KIND_LABELS[payment.kind]} ·{' '}
            {PAYMENT_METHOD_LABELS[payment.method]} ·{' '}
            {formatMexicoDate(payment.paidAt)}
          </p>
        </div>
        {canDelete && !confirming ? (
          <Button
            className="min-h-11"
            onClick={() => setConfirming(true)}
            type="button"
            variant="ghost"
          >
            Borrar pago
          </Button>
        ) : null}
      </div>

      {canDelete && confirming ? (
        <form action={formAction} className="flex flex-wrap items-center gap-2">
          <input name="orderId" type="hidden" value={orderId} />
          <input name="paymentId" type="hidden" value={payment.id} />
          <p className="mr-auto text-sm font-semibold text-chocolate">
            ¿Borrar este pago de {formatPesos(payment.amountCents)}?
          </p>
          <SubmitButton pendingLabel="Borrando…" variant="outline">
            Sí, borrar
          </SubmitButton>
          <Button
            className="min-h-11"
            onClick={() => setConfirming(false)}
            type="button"
            variant="ghost"
          >
            No
          </Button>
        </form>
      ) : null}

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </li>
  )
}
