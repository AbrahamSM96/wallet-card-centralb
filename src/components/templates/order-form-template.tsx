import { PageHeader } from '@/components/molecules/page-header'
import {
  OrderForm,
  type OrderFormAction,
} from '@/components/organisms/order-form'
import {
  type OrderCatalogOption,
  type OrderFormDraft,
} from '@/components/organisms/order-form-model'
import type { ReactNode } from 'react'

const DESCRIPTIONS = {
  create:
    'Los totales se calculan con el catálogo y los costos vigentes. El número del pedido se asigna al guardar.',
  edit: 'Los productos que ya estaban conservan su precio y costo guardados. Los pagos y el estado se cambian desde el detalle del pedido.',
} as const

type OrderFormTemplateProps = {
  action: OrderFormAction
  cancelHref: string
  catalog: OrderCatalogOption[]
  /** Inbox draft behind this order, when the form was prefilled from one. */
  draftId?: string
  draft: OrderFormDraft
  /** Banner shown above the form (for example the inbox draft notice). */
  notice?: ReactNode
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
 * @param props.draftId - Inbox draft behind this order, if any.
 * @param props.draft - Starting form values.
 * @param props.notice - Banner shown above the form, if any.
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
  draftId,
  mode,
  notice,
  orderId,
  submitLabel,
  title,
}: OrderFormTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description={DESCRIPTIONS[mode]}
        eyebrow="Ventas"
        title={title}
      />
      {notice}
      <OrderForm
        action={action}
        cancelHref={cancelHref}
        catalog={catalog}
        draftId={draftId}
        initialDraft={draft}
        mode={mode}
        orderId={orderId}
        submitLabel={submitLabel}
      />
    </div>
  )
}
