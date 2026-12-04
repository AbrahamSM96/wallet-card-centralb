import { Select } from '@/components/atoms/select'
import { FormField } from '@/components/molecules/form-field'
import { OrderFormSection } from '@/components/organisms/order-form-section'
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
} from '@/domain/orders/types'

import type { OrderFormDraft } from './order-form-model'

type OrderInitialSectionProps = {
  draft: Pick<OrderFormDraft, 'depositAmount' | 'depositMethod' | 'status'>
  onChange: (patch: Partial<OrderFormDraft>) => void
}

const INITIAL_STATUSES = ['quote', 'confirmed', 'delivered'] as const

/**
 * Create-only block: starting status and an optional deposit.
 *
 * @param props - Initial status and deposit fields.
 * @param props.draft - Initial-state draft fields.
 * @param props.onChange - Applies a partial draft change.
 */
export function OrderInitialSection({
  draft,
  onChange,
}: OrderInitialSectionProps): React.JSX.Element {
  return (
    <OrderFormSection title="Estado inicial y anticipo">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label className="block text-sm font-medium" htmlFor="status">
            Estado inicial
          </label>
          <Select
            className="h-11"
            id="status"
            name="status"
            onChange={(event) =>
              onChange({
                status: event.currentTarget.value as OrderFormDraft['status'],
              })
            }
            value={draft.status}
          >
            {INITIAL_STATUSES.map((status) => (
              <option key={status} value={status}>
                {ORDER_STATUS_LABELS[status]}
              </option>
            ))}
          </Select>
        </div>
        <FormField
          className="h-11"
          id="depositAmount"
          inputMode="decimal"
          label="Anticipo (opcional)"
          min={0}
          name="depositAmount"
          onChange={(event) =>
            onChange({ depositAmount: event.currentTarget.value })
          }
          placeholder="0"
          step="0.01"
          type="number"
          value={draft.depositAmount}
        />
        <div className="space-y-1.5">
          <label className="block text-sm font-medium" htmlFor="depositMethod">
            Método del anticipo
          </label>
          <Select
            className="h-11"
            id="depositMethod"
            name="depositMethod"
            onChange={(event) =>
              onChange({
                depositMethod: event.currentTarget
                  .value as OrderFormDraft['depositMethod'],
              })
            }
            value={draft.depositMethod}
          >
            <option value="">Sin anticipo</option>
            {PAYMENT_METHODS.map((method) => (
              <option key={method} value={method}>
                {PAYMENT_METHOD_LABELS[method]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <p className="text-xs text-cacao">
        Si creas el pedido como entregado, no se sella solo: el sello se agrega
        después con el botón Sellar.
      </p>
    </OrderFormSection>
  )
}
