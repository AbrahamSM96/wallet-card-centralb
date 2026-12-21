'use client'

import { updateOrderItemCostAction } from '@/app/(admin)/admin/pedidos/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import type { OrderFormState } from '@/domain/orders/order'
import { formatPesos } from '@/lib/money'
import { useActionState, useState } from 'react'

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
  // Close the inline form once a save succeeds (state adjusted during render).
  const [seenState, setSeenState] = useState(state)
  if (state !== seenState) {
    setSeenState(state)
    if (state.success) setEditing(false)
  }
  const canUseCurrent =
    currentProductCostCents !== null &&
    currentProductCostCents !== unitCostCents

  return (
    <div className="space-y-2 text-xs text-cacao">
      <p>
        {/* Same rule as the sales report: a line without its own cost is
            counted at today's catalog cost, shown here as an estimate. */}
        {unitCostCents !== null
          ? `Costo ${formatPesos(quantity * unitCostCents)} (${formatPesos(unitCostCents)} c/u)`
          : currentProductCostCents !== null
            ? `Costo de catálogo ${formatPesos(quantity * currentProductCostCents)} (${formatPesos(currentProductCostCents)} c/u, estimado)`
            : 'Sin costo'}
      </p>

      {canEdit && !editing ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            className="min-h-11"
            onClick={() => setEditing(true)}
            type="button"
            variant="ghost"
          >
            Editar costo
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
        </div>
      ) : null}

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
            id={`item-cost-${itemId}`}
            inputMode="decimal"
            label="Costo unitario ($)"
            name="cost"
            placeholder="Sin costo"
          />
          <SubmitButton pendingLabel="Guardando…" variant="outline">
            Guardar
          </SubmitButton>
          <Button
            className="min-h-11"
            onClick={() => setEditing(false)}
            type="button"
            variant="ghost"
          >
            Cancelar
          </Button>
        </form>
      ) : null}

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </div>
  )
}
