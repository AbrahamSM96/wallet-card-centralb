'use client'

import {
  deactivateCustomerAction,
  reactivateCustomerAction,
} from '@/app/(admin)/admin/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { Input } from '@/components/atoms/input'
import { SubmitButton } from '@/components/atoms/submit-button'
import { useActionState, useState } from 'react'

type CustomerStatusPanelProps = {
  customerId: string
  deactivatedAt: Date | null
}

/**
 * Deactivates a customer after an inline confirmation, or reactivates one.
 *
 * @param props - Customer identity and deactivation state.
 * @param props.customerId - Customer identifier.
 * @param props.deactivatedAt - Deactivation time, or null when active.
 */
export function CustomerStatusPanel({
  customerId,
  deactivatedAt,
}: CustomerStatusPanelProps): React.JSX.Element {
  const [deactivateState, deactivateAction] = useActionState(
    deactivateCustomerAction,
    {}
  )
  const [reactivateState, reactivateAction] = useActionState(
    reactivateCustomerAction,
    {}
  )
  const [confirming, setConfirming] = useState(false)

  if (deactivatedAt) {
    return (
      <section className="space-y-4 rounded-[24px] border border-cacao/20 bg-white p-5">
        <div>
          <h2 className="font-semibold">Cliente desactivado</h2>
          <p className="mt-1 text-sm text-cacao">
            Desactivado el{' '}
            {deactivatedAt.toLocaleDateString('es-MX', { dateStyle: 'long' })}.
            Su tarjeta quedó anulada; al reactivarlo puedes emitirle una nueva.
          </p>
        </div>
        <form action={reactivateAction} className="space-y-2">
          <Input name="customerId" type="hidden" value={customerId} />
          <SubmitButton pendingLabel="Reactivando…">
            Reactivar cliente
          </SubmitButton>
          {reactivateState.error ? (
            <Alert tone="error">{reactivateState.error}</Alert>
          ) : null}
        </form>
      </section>
    )
  }

  return (
    <section className="space-y-4 rounded-[24px] border border-cacao/20 bg-white p-5">
      <div>
        <h2 className="font-semibold">Desactivar cliente</h2>
        <p className="mt-1 text-sm text-cacao">
          Lo oculta del panel y anula su tarjeta en Wallet. Sus pedidos se
          conservan.
        </p>
      </div>
      {confirming ? (
        <form action={deactivateAction} className="space-y-3">
          <Input name="customerId" type="hidden" value={customerId} />
          <p className="text-sm font-medium">
            ¿Seguro? La tarjeta actual no se puede recuperar.
          </p>
          <div className="flex flex-wrap gap-3">
            <SubmitButton pendingLabel="Desactivando…">
              Sí, desactivar
            </SubmitButton>
            <Button
              onClick={() => setConfirming(false)}
              type="button"
              variant="ghost"
            >
              Cancelar
            </Button>
          </div>
        </form>
      ) : (
        <Button
          onClick={() => setConfirming(true)}
          type="button"
          variant="outline"
        >
          Desactivar cliente
        </Button>
      )}
      {deactivateState.error ? (
        <Alert tone="error">{deactivateState.error}</Alert>
      ) : null}
    </section>
  )
}
