import { FormField } from '@/components/molecules/form-field'
import { OrderFormSection } from '@/components/organisms/order-form-section'

import type { OrderFormDraft } from './order-form-model'

type OrderMoneySectionProps = {
  draft: Pick<OrderFormDraft, 'discount' | 'shipping' | 'shippingCost'>
  onChange: (patch: Partial<OrderFormDraft>) => void
}

/**
 * Shipping charged to the customer, shipping cost, and discount, in pesos.
 *
 * @param props - Money fields and change handler.
 * @param props.draft - Money-related draft fields.
 * @param props.onChange - Applies a partial draft change.
 */
export function OrderMoneySection({
  draft,
  onChange,
}: OrderMoneySectionProps): React.JSX.Element {
  return (
    <OrderFormSection title="Envío y descuento">
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          className="h-11"
          id="shipping"
          inputMode="decimal"
          label="Envío cobrado"
          min={0}
          name="shipping"
          onChange={(event) =>
            onChange({ shipping: event.currentTarget.value })
          }
          placeholder="0"
          step="0.01"
          type="number"
          value={draft.shipping}
        />
        <FormField
          className="h-11"
          id="shippingCost"
          inputMode="decimal"
          label="Costo de envío"
          min={0}
          name="shippingCost"
          onChange={(event) =>
            onChange({ shippingCost: event.currentTarget.value })
          }
          placeholder="0"
          step="0.01"
          type="number"
          value={draft.shippingCost}
        />
        <FormField
          className="h-11"
          id="discount"
          inputMode="decimal"
          label="Descuento"
          min={0}
          name="discount"
          onChange={(event) =>
            onChange({ discount: event.currentTarget.value })
          }
          placeholder="0"
          step="0.01"
          type="number"
          value={draft.discount}
        />
      </div>
      <p className="text-xs text-cacao">
        Envío cobrado es lo que paga el cliente; costo de envío es lo que te
        cuesta a ti. El descuento no puede ser mayor al subtotal.
      </p>
    </OrderFormSection>
  )
}
