import { FormField } from '@/components/molecules/form-field'
import { OrderCustomerPicker } from '@/components/organisms/order-customer-picker'
import { OrderFormSection } from '@/components/organisms/order-form-section'

import type { OrderFormDraft } from './order-form-model'

type OrderCustomerSectionProps = {
  draft: Pick<OrderFormDraft, 'contactName' | 'contactPhone' | 'customer'>
  onChange: (patch: Partial<OrderFormDraft>) => void
}

/**
 * Customer block: pick an existing customer, or type a name and phone.
 *
 * @param props - Draft customer fields and change handler.
 * @param props.draft - Customer-related draft fields.
 * @param props.onChange - Applies a partial draft change.
 */
export function OrderCustomerSection({
  draft,
  onChange,
}: OrderCustomerSectionProps): React.JSX.Element {
  return (
    <OrderFormSection title="Cliente">
      <OrderCustomerPicker
        onSelect={(customer) =>
          onChange({ contactName: '', contactPhone: '', customer })
        }
        selected={draft.customer}
      />
      {draft.customer ? null : (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            autoComplete="off"
            className="h-11"
            id="contactName"
            label="Nombre de contacto"
            maxLength={120}
            name="contactName"
            onChange={(event) =>
              onChange({ contactName: event.currentTarget.value })
            }
            placeholder="Ej. Ana López"
            required
            value={draft.contactName}
          />
          <FormField
            autoComplete="off"
            className="h-11"
            id="contactPhone"
            inputMode="tel"
            label="Teléfono (opcional)"
            maxLength={40}
            name="contactPhone"
            onChange={(event) =>
              onChange({ contactPhone: event.currentTarget.value })
            }
            placeholder="55 1234 5678"
            type="tel"
            value={draft.contactPhone}
          />
        </div>
      )}
    </OrderFormSection>
  )
}
