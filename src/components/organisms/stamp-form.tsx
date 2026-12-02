'use client'

import { addStampAction } from '@/app/(admin)/admin/actions'
import { ActionLink } from '@/components/atoms/action-link'
import { Alert } from '@/components/atoms/alert'
import { Input } from '@/components/atoms/input'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import { useActionState, useEffect, useRef } from 'react'

type StampFormProps = {
  cardId: string
  customerId: string
  scanMode?: boolean
}

/**
 * Adds an order-backed stamp from a mobile-friendly form.
 *
 * @param props - Target card.
 * @param props.cardId - Card identifier.
 * @param props.customerId - Customer identifier used for targeted refresh.
 * @param props.scanMode - Whether to focus the form after a QR scan.
 */
export function StampForm({
  cardId,
  customerId,
  scanMode = false,
}: StampFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(addStampAction, {})
  const formRef = useRef<HTMLFormElement>(null)
  const orderNumberRef = useRef<HTMLInputElement>(null)

  useEffect((): (() => void) | undefined => {
    if (!scanMode) return
    const frame = requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      orderNumberRef.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(frame)
  }, [scanMode])

  return (
    <form action={formAction} className="space-y-4" ref={formRef}>
      <Input name="cardId" type="hidden" value={cardId} />
      <Input name="customerId" type="hidden" value={customerId} />
      <FormField
        autoCapitalize="characters"
        id="orderNumber"
        label="Número de pedido"
        name="orderNumber"
        placeholder="#1234"
        ref={orderNumberRef}
        required
      />
      <FormField
        id="note"
        label="Nota (opcional)"
        name="note"
        placeholder="Entrega a domicilio"
      />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? (
        <div className="space-y-3">
          <Alert tone="success">{state.success}</Alert>
          {scanMode ? (
            <ActionLink href="/admin/escanear" variant="secondary">
              Escanear otra tarjeta
            </ActionLink>
          ) : null}
        </div>
      ) : null}
      <SubmitButton pendingLabel="Agregando sello…">+1 sello</SubmitButton>
    </form>
  )
}
