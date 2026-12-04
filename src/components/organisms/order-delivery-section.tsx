import { FormField } from '@/components/molecules/form-field'
import { TextAreaField } from '@/components/molecules/text-area-field'
import { OrderFormSection } from '@/components/organisms/order-form-section'
import {
  ORDER_FULFILLMENT_LABELS,
  ORDER_FULFILLMENTS,
} from '@/domain/orders/types'

import type { OrderFormDraft } from './order-form-model'

type OrderDeliverySectionProps = {
  draft: Pick<
    OrderFormDraft,
    'address' | 'deliveryDate' | 'deliveryTime' | 'fulfillment' | 'zone'
  >
  onChange: (patch: Partial<OrderFormDraft>) => void
}

/**
 * Delivery block: date, optional time, pickup or delivery, and the address.
 *
 * @param props - Delivery fields and change handler.
 * @param props.draft - Delivery-related draft fields.
 * @param props.onChange - Applies a partial draft change.
 */
export function OrderDeliverySection({
  draft,
  onChange,
}: OrderDeliverySectionProps): React.JSX.Element {
  const isDelivery = draft.fulfillment === 'delivery'

  return (
    <OrderFormSection title="Entrega">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-2 text-sm font-semibold text-cacao">
          Tipo de entrega
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {ORDER_FULFILLMENTS.map((fulfillment) => (
            <label
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-cacao/25 bg-white px-3 text-sm font-semibold has-[:checked]:border-noche has-[:checked]:bg-crema has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-caramelo/40"
              key={fulfillment}
            >
              <input
                checked={draft.fulfillment === fulfillment}
                className="size-4 accent-noche"
                name="fulfillment"
                onChange={() => onChange({ fulfillment })}
                type="radio"
                value={fulfillment}
              />
              {ORDER_FULFILLMENT_LABELS[fulfillment]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          className="h-11"
          id="deliveryDate"
          label="Fecha de entrega"
          name="deliveryDate"
          onChange={(event) =>
            onChange({ deliveryDate: event.currentTarget.value })
          }
          required
          type="date"
          value={draft.deliveryDate}
        />
        <FormField
          className="h-11"
          id="deliveryTime"
          label="Hora (opcional)"
          maxLength={40}
          name="deliveryTime"
          onChange={(event) =>
            onChange({ deliveryTime: event.currentTarget.value })
          }
          placeholder="Ej. 4 pm, tarde"
          value={draft.deliveryTime}
        />
      </div>

      {isDelivery ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextAreaField
              id="address"
              label="Dirección de entrega"
              maxLength={300}
              name="address"
              onChange={(event) =>
                onChange({ address: event.currentTarget.value })
              }
              required
              rows={2}
              value={draft.address}
            />
          </div>
          <FormField
            className="h-11"
            id="zone"
            label="Zona (opcional)"
            maxLength={100}
            name="zone"
            onChange={(event) => onChange({ zone: event.currentTarget.value })}
            value={draft.zone}
          />
        </div>
      ) : null}
    </OrderFormSection>
  )
}
