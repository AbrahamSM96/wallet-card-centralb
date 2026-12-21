'use client'

import { updateOrderItemCostAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import type { OrderFormState } from '@/domain/orders/order'
import { formatPesos } from '@/lib/money'
import { cn } from '@/lib/utils'
import { useActionState, useEffect, useRef, useState } from 'react'

import { centsToPesosInput } from './order-form-model'

type OrderItemCostProps = {
  /** Whether the order still allows changing costs (not cancelled). */
  canEdit: boolean
  /** Resolved catalog cost today, when the line has a product. */
  currentProductCostCents: number | null
  itemId: string
  orderId: string
  quantity: number
  unitCostCents: number | null
}

/**
 * Shows the cost of one order line with inline editing and a shortcut to the
 * current catalog cost.
 *
 * @param props - Line cost data and the identifiers the action needs.
 * @param props.canEdit - Whether editing controls are shown.
 * @param props.currentProductCostCents - Current catalog cost, if known.
 * @param props.itemId - Line identifier.
 * @param props.orderId - Order identifier.
 * @param props.quantity - Line quantity.
 * @param props.unitCostCents - Saved unit cost, or null when unknown.
 */
export function OrderItemCost({
  canEdit,
  currentProductCostCents,
  itemId,
  orderId,
  quantity,
  unitCostCents,
}: OrderItemCostProps): React.JSX.Element {
  const [state, formAction] = useActionState<OrderFormState, FormData>(
    updateOrderItemCostAction,
    {}
  )
  const [editing, setEditing] = useState(false)
  const [showResult, setShowResult] = useState(false)
  const editButtonRef = useRef<HTMLButtonElement>(null)
  // Focus follows the inline form: into the input when it opens, back to
  // the edit button when it closes, so keyboard users never land on <body>.
  // A fresh object per request, so asking for the same target twice still
  // runs the effect.
  const [focusRequest, setFocusRequest] = useState<{
    target: 'button' | 'input'
  } | null>(null)
  const inputId = `item-cost-${itemId}`

  // A new action result shows its message; a success also closes the form
  // (state adjusted during render, not in an effect).
  const [seenState, setSeenState] = useState(state)
  if (state !== seenState) {
    setSeenState(state)
    setShowResult(true)
    if (state.success) {
      setEditing(false)
      setFocusRequest({ target: 'button' })
    }
  }

  useEffect(() => {
    if (focusRequest?.target === 'input') {
      document.getElementById(inputId)?.focus()
    }
    if (focusRequest?.target === 'button') editButtonRef.current?.focus()
  }, [focusRequest, inputId])

  /** Opens the inline form and clears the previous result. */
  function startEditing(): void {
    setEditing(true)
    setShowResult(false)
    setFocusRequest({ target: 'input' })
  }

  /** Closes the inline form without saving. */
  function stopEditing(): void {
    setEditing(false)
    setShowResult(false)
    setFocusRequest({ target: 'button' })
  }

  const hasOwnCost = unitCostCents !== null
  const canUseCurrent =
    currentProductCostCents !== null &&
    currentProductCostCents !== unitCostCents
  const missing = !hasOwnCost && currentProductCostCents === null

  return (
    <div className="space-y-2 text-xs text-cacao">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {/* Same rule as the sales report: a line without its own cost is
            counted at today's catalog cost, shown here as an estimate. */}
        <p
          className={cn(
            'mr-auto',
            missing &&
              'rounded-full bg-caramelo/20 px-2 py-1 font-semibold text-chocolate'
          )}
        >
          {hasOwnCost
            ? `Costo ${formatPesos(quantity * unitCostCents)} (${formatPesos(unitCostCents)} c/u)`
            : currentProductCostCents !== null
              ? `Costo de catálogo ${formatPesos(quantity * currentProductCostCents)} (${formatPesos(currentProductCostCents)} c/u, estimado)`
              : 'Sin costo · ganancia incompleta'}
        </p>
        {canEdit && !editing ? (
          <>
            <Button
              className="min-h-11"
              onClick={startEditing}
              ref={editButtonRef}
              type="button"
              variant={missing ? 'outline' : 'ghost'}
            >
              {hasOwnCost ? 'Editar costo' : 'Agregar costo'}
            </Button>
            {canUseCurrent ? (
              <form action={formAction}>
                <input name="orderId" type="hidden" value={orderId} />
                <input name="itemId" type="hidden" value={itemId} />
                <input
                  name="cost"
                  type="hidden"
                  value={centsToPesosInput(currentProductCostCents)}
                />
                <SubmitButton pendingLabel="Guardando…" variant="outline">
                  Usar costo actual ({formatPesos(currentProductCostCents)})
                </SubmitButton>
              </form>
            ) : null}
          </>
        ) : null}
      </div>

      {canEdit && editing ? (
        <form
          action={formAction}
          className="flex flex-wrap items-end justify-end gap-2"
        >
          <input name="orderId" type="hidden" value={orderId} />
          <input name="itemId" type="hidden" value={itemId} />
          <FormField
            className="h-11 w-32"
            defaultValue={
              unitCostCents === null ? '' : centsToPesosInput(unitCostCents)
            }
            id={inputId}
            inputMode="decimal"
            label="Costo unitario ($)"
            name="cost"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault()
                stopEditing()
              }
            }}
            placeholder="0.00"
          />
          <SubmitButton pendingLabel="Guardando…">Guardar</SubmitButton>
          <Button
            className="min-h-11"
            onClick={stopEditing}
            type="button"
            variant="ghost"
          >
            Cancelar
          </Button>
        </form>
      ) : null}

      <div aria-live="polite">
        {showResult && state.error ? (
          <Alert tone="error">{state.error}</Alert>
        ) : null}
        {showResult && state.success ? (
          <Alert tone="success">{state.success}</Alert>
        ) : null}
      </div>
    </div>
  )
}
