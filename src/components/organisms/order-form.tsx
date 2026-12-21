'use client'

import { ActionLink } from '@/components/atoms/action-link'
import { Alert } from '@/components/atoms/alert'
import { Label } from '@/components/atoms/label'
import { Select } from '@/components/atoms/select'
import { SubmitButton } from '@/components/atoms/submit-button'
import { TextAreaField } from '@/components/molecules/text-area-field'
import { OrderCustomerSection } from '@/components/organisms/order-customer-section'
import { OrderDeliverySection } from '@/components/organisms/order-delivery-section'
import {
  calculateDraftTotals,
  linesWithoutCost,
  type OrderCatalogOption,
  type OrderDraftLine,
  type OrderFormDraft,
  serializeDraftLines,
} from '@/components/organisms/order-form-model'
import { OrderFormSection } from '@/components/organisms/order-form-section'
import { OrderInitialSection } from '@/components/organisms/order-initial-section'
import { OrderItemsSection } from '@/components/organisms/order-items-section'
import { OrderMoneySection } from '@/components/organisms/order-money-section'
import { OrderTotalsBar } from '@/components/organisms/order-totals-bar'
import { OrderTotalsPanel } from '@/components/organisms/order-totals-panel'
import type { OrderFormState } from '@/domain/orders/order'
import {
  ORDER_CHANNEL_LABELS,
  ORDER_CHANNELS,
  type OrderChannel,
} from '@/domain/orders/types'
import { useActionState, useEffect, useRef, useState } from 'react'

const SUMMARY_ID = 'order-summary'

export type OrderFormAction = (
  previousState: OrderFormState,
  formData: FormData
) => Promise<OrderFormState>

type OrderFormProps = {
  action: OrderFormAction
  cancelHref: string
  catalog: OrderCatalogOption[]
  /** Inbox draft this order is created from (create mode only). */
  draftId?: string
  initialDraft: OrderFormDraft
  mode: 'create' | 'edit'
  orderId?: string
  submitLabel: string
}

/**
 * Creates or edits an order. The browser only helps: totals are a live
 * preview and every rule is enforced again by the server action.
 *
 * @param props - Action, catalog, starting draft, and mode.
 * @param props.action - Server action that saves the order.
 * @param props.cancelHref - Where the "Cancelar" link goes.
 * @param props.catalog - Catalog products with resolved costs.
 * @param props.draftId - Inbox draft behind this order, sent as a hidden field.
 * @param props.initialDraft - Starting values (blank or from a saved order).
 * @param props.mode - Create a new order or edit an open one.
 * @param props.orderId - Order identifier when editing.
 * @param props.submitLabel - Submit button label.
 */
export function OrderForm({
  action,
  cancelHref,
  catalog,
  draftId,
  initialDraft,
  mode,
  orderId,
  submitLabel,
}: OrderFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(action, {})
  const [draft, setDraft] = useState(initialDraft)
  const errorRef = useRef<HTMLDivElement>(null)
  const totals = calculateDraftTotals(draft)
  const missingCostLines = linesWithoutCost(draft.lines)

  // Each failed save returns a new state object: bring its message into view
  // and announce it, even when Enter was pressed in a field far above.
  useEffect(() => {
    if (state.error) errorRef.current?.focus()
  }, [state])

  /**
   * Merges a partial change into the draft.
   *
   * @param patch - Fields that changed.
   */
  function update(patch: Partial<OrderFormDraft>): void {
    setDraft((current) => ({ ...current, ...patch }))
  }

  /**
   * Replaces the order lines.
   *
   * @param lines - Next list of lines.
   */
  function updateLines(lines: OrderDraftLine[]): void {
    update({ lines })
  }

  return (
    <form
      action={formAction}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
    >
      {orderId ? <input name="orderId" type="hidden" value={orderId} /> : null}
      {draftId ? <input name="draftId" type="hidden" value={draftId} /> : null}
      <input name="customerId" type="hidden" value={draft.customer?.id ?? ''} />
      <input
        name="items"
        type="hidden"
        value={serializeDraftLines(draft.lines)}
      />

      <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
        <OrderCustomerSection draft={draft} onChange={update} />

        <OrderFormSection title="Canal">
          <div className="max-w-sm space-y-1.5">
            <Label htmlFor="channel">¿Por dónde llegó el pedido?</Label>
            <Select
              className="h-11"
              id="channel"
              name="channel"
              onChange={(event) =>
                update({
                  channel: event.currentTarget.value as OrderChannel,
                })
              }
              value={draft.channel}
            >
              {ORDER_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {ORDER_CHANNEL_LABELS[channel]}
                </option>
              ))}
            </Select>
          </div>
        </OrderFormSection>

        <OrderDeliverySection draft={draft} onChange={update} />

        <OrderItemsSection
          catalog={catalog}
          lines={draft.lines}
          onChange={updateLines}
        />

        <OrderMoneySection draft={draft} onChange={update} />

        <OrderFormSection title="Notas">
          <TextAreaField
            id="notes"
            label="Notas del pedido (opcional)"
            maxLength={2000}
            name="notes"
            onChange={(event) => update({ notes: event.currentTarget.value })}
            rows={3}
            value={draft.notes}
          />
        </OrderFormSection>

        {mode === 'create' ? (
          <OrderInitialSection draft={draft} onChange={update} />
        ) : null}

        <OrderTotalsBar summaryId={SUMMARY_ID} totals={totals} />
      </div>

      {/* Narrow screens: full summary right before the actions. Wide screens:
          a sticky side column spanning the sections and the actions. */}
      <div
        className="scroll-mt-6 self-start lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        id={SUMMARY_ID}
      >
        <OrderTotalsPanel totals={totals} />
      </div>

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <div className="space-y-3">
          {state.error ? (
            <div
              className="scroll-mt-6 outline-none"
              ref={errorRef}
              tabIndex={-1}
            >
              <Alert tone="error">{state.error}</Alert>
            </div>
          ) : null}
          {missingCostLines.length > 0 ? (
            <p className="rounded-lg border border-caramelo bg-crema px-3 py-2 text-sm text-chocolate">
              Sin costo: {missingCostLines.join(', ')}. La ganancia de este
              pedido quedará incompleta en los reportes. Puedes capturar el
              costo ahora o después en el detalle del pedido.
            </p>
          ) : null}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <SubmitButton pendingLabel="Guardando pedido…">
              {submitLabel}
            </SubmitButton>
            <ActionLink href={cancelHref} variant="secondary">
              Cancelar
            </ActionLink>
          </div>
        </div>
      </div>
    </form>
  )
}
