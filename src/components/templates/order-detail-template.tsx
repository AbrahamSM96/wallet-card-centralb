import { ActionLink } from '@/components/atoms/action-link'
import { Notice } from '@/components/molecules/notice'
import { PageHeader } from '@/components/molecules/page-header'
import { OrderFormSection } from '@/components/organisms/order-form-section'
import { OrderLinesTable } from '@/components/organisms/order-lines-table'
import { OrderNotesForm } from '@/components/organisms/order-notes-form'
import { OrderPaymentsSection } from '@/components/organisms/order-payments-section'
import { OrderStampSection } from '@/components/organisms/order-stamp-section'
import { OrderStatusActions } from '@/components/organisms/order-status-actions'
import { OrderSummaryCard } from '@/components/organisms/order-summary-card'
import { OrderTotalsPanel } from '@/components/organisms/order-totals-panel'
import { ORDER_STATUS_LABELS } from '@/domain/orders/types'
import type { OrderDetail } from '@/domain/orders/views'

type OrderDetailTemplateProps = {
  detail: OrderDetail
  /** Explains why "Editar" landed here instead of on the edit form. */
  showNotEditableNotice?: boolean
}

/**
 * Composes one order: summary, lines, payments, notes, totals, status, stamp.
 *
 * @param props - Full order detail from the server.
 * @param props.detail - Order, totals, customer, and allowed actions.
 * @param props.showNotEditableNotice - Whether to explain a bounced edit.
 */
export function OrderDetailTemplate({
  detail,
  showNotEditableNotice = false,
}: OrderDetailTemplateProps): React.JSX.Element {
  const { order } = detail
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          detail.editable ? (
            <ActionLink
              href={`/admin/pedidos/${order.id}/editar`}
              variant="secondary"
            >
              Editar pedido
            </ActionLink>
          ) : null
        }
        description="Resumen, productos, pagos y sello. Los cambios se guardan al instante."
        eyebrow="Pedidos"
        title={order.orderNumber}
      />

      {showNotEditableNotice ? (
        <Notice tone="warning">
          Este pedido está {ORDER_STATUS_LABELS[order.status].toLowerCase()},
          así que ya no se puede editar. Solo se editan cotizaciones y pedidos
          confirmados.
        </Notice>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <OrderFormSection title="Resumen">
            <OrderSummaryCard customer={detail.customer} order={order} />
          </OrderFormSection>
          <OrderFormSection title="Productos">
            <OrderLinesTable
              canEditCosts={order.status !== 'cancelled'}
              items={order.items}
              orderId={order.id}
            />
          </OrderFormSection>
          <OrderFormSection title="Pagos">
            <OrderPaymentsSection
              orderId={order.id}
              payments={order.payments}
              status={order.status}
            />
          </OrderFormSection>
          <OrderFormSection title="Notas">
            <OrderNotesForm notes={order.notes ?? ''} orderId={order.id} />
          </OrderFormSection>
        </div>

        <div className="min-w-0 space-y-5 lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1 lg:self-start">
          <OrderTotalsPanel totals={detail.totals} />
          {detail.nextStatuses.length > 0 ? (
            <OrderFormSection title="Cambiar estado">
              <OrderStatusActions
                nextStatuses={detail.nextStatuses}
                orderId={order.id}
              />
            </OrderFormSection>
          ) : null}
          <OrderFormSection title="Sello del cliente">
            <OrderStampSection
              contactPhone={order.contactPhone}
              customer={detail.customer}
              orderId={order.id}
              orderStatus={order.status}
              stampedAt={order.stampedAt}
              stampStatus={detail.stampStatus}
            />
          </OrderFormSection>
        </div>
      </div>
    </div>
  )
}
