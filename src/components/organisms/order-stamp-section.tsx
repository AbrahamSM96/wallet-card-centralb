import { Badge } from '@/components/atoms/badge'
import { OrderStampButton } from '@/components/organisms/order-stamp-button'
import type { OrderStampStatus } from '@/domain/orders/types'
import type { OrderDetailCustomer } from '@/domain/orders/views'
import { formatMexicoDate } from '@/lib/order-dates'

type OrderStampSectionProps = {
  customer: OrderDetailCustomer | null
  orderId: string
  stampedAt: Date | null
  stampStatus: OrderStampStatus
}

/**
 * Shows the loyalty stamp state of an order and the manual "Sellar" action.
 *
 * Delivering an order never stamps it on its own; the notice invites the
 * administrator to press Sellar.
 *
 * @param props - Stamp status, customer, and stamp timestamp.
 * @param props.customer - Linked customer, if any.
 * @param props.orderId - Order identifier.
 * @param props.stampedAt - When the stamp was recorded.
 * @param props.stampStatus - Derived stamp state.
 */
export function OrderStampSection({
  customer,
  orderId,
  stampStatus,
  stampedAt,
}: OrderStampSectionProps): React.JSX.Element {
  if (stampStatus === 'stamped') {
    return (
      <div className="space-y-2">
        <Badge tone="green">Sellado</Badge>
        {stampedAt ? (
          <p className="text-sm text-cacao">
            Sello registrado el {formatMexicoDate(stampedAt)}.
          </p>
        ) : null}
      </div>
    )
  }

  if (stampStatus === 'ready') {
    return (
      <div className="space-y-3 rounded-2xl border border-caramelo/60 bg-caramelo/15 p-4">
        <p className="font-semibold text-chocolate">Listo para sellar</p>
        <p className="text-sm text-cacao">
          El pedido está entregado y {customer?.name ?? 'el cliente'} tiene
          tarjeta activa. Sella cuando lo confirmes.
        </p>
        <OrderStampButton orderId={orderId} />
      </div>
    )
  }

  if (stampStatus === 'no_card') {
    return (
      <div className="space-y-2">
        <Badge tone="stone">Sin tarjeta</Badge>
        <p className="text-sm text-cacao">
          {customer
            ? `${customer.name} no tiene una tarjeta activa, así que el pedido no se puede sellar.`
            : 'El pedido no tiene un cliente ligado, así que no se puede sellar.'}
        </p>
      </div>
    )
  }

  return (
    <p className="text-sm text-cacao">
      Se podrá sellar cuando el pedido esté entregado.
    </p>
  )
}
