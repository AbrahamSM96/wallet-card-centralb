import { PageHeader } from '@/components/molecules/page-header'
import {
  OrderForm,
  type OrderFormAction,
} from '@/components/organisms/order-form'
import {
  type OrderCatalogOption,
  type OrderFormDraft,
} from '@/components/organisms/order-form-model'

type OrderFormTemplateProps = {
  action: OrderFormAction
  cancelHref: string
  catalog: OrderCatalogOption[]
  draft: OrderFormDraft
  mode: 'create' | 'edit'
  orderId?: string
  submitLabel: string
  title: string
}

/**
 * Composes the create and edit order pages around the order form.
 *
 * @param props - Action, catalog, draft, and page copy.
 * @param props.action - Server action that saves the order.
 * @param props.cancelHref - Where the cancel link goes.
 * @param props.catalog - Catalog products with resolved costs.
 * @param props.draft - Starting form values.
 * @param props.mode - Create or edit.
 * @param props.orderId - Order identifier when editing.
 * @param props.submitLabel - Submit button label.
 * @param props.title - Page heading.
 */
export function OrderFormTemplate({
  action,
  cancelHref,
  catalog,
  draft,
  mode,
  orderId,
  submitLabel,
  title,
}: OrderFormTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Los totales se calculan con el catálogo y los costos vigentes. El número del pedido se asigna al guardar."
        eyebrow="Ventas"
        title={title}
      />
      <OrderForm
        action={action}
        cancelHref={cancelHref}
        catalog={catalog}
        initialDraft={draft}
        mode={mode}
        orderId={orderId}
        submitLabel={submitLabel}
      />
    </div>
  )
}
