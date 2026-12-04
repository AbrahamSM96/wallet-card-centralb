import { OrderStatusButton } from '@/components/organisms/order-status-button'
import { ORDER_STATUS_LABELS, type OrderStatus } from '@/domain/orders/types'

type OrderStatusActionsProps = {
  nextStatuses: OrderStatus[]
  orderId: string
}

/** Button copy for the statuses an order can move to from the panel. */
const ACTION_COPY: Partial<
  Record<OrderStatus, { confirmMessage?: string; label: string }>
> = {
  cancelled: {
    confirmMessage: '¿Cancelar este pedido? No se puede deshacer.',
    label: 'Cancelar pedido',
  },
  confirmed: { label: 'Marcar como confirmado' },
  delivered: { label: 'Marcar como entregado' },
}

/**
 * Lists the status changes allowed from the current status.
 *
 * @param props - Allowed next statuses and the order identifier.
 * @param props.nextStatuses - Statuses reachable from the current one.
 * @param props.orderId - Order to change.
 */
export function OrderStatusActions({
  nextStatuses,
  orderId,
}: OrderStatusActionsProps): React.JSX.Element {
  if (nextStatuses.length === 0) {
    return (
      <p className="text-sm text-cacao">Este pedido ya no cambia de estado.</p>
    )
  }

  return (
    <div className="space-y-4">
      {nextStatuses.map((status) => (
        <OrderStatusButton
          confirmMessage={ACTION_COPY[status]?.confirmMessage}
          key={status}
          label={ACTION_COPY[status]?.label ?? ORDER_STATUS_LABELS[status]}
          orderId={orderId}
          status={status}
        />
      ))}
      <p className="text-xs text-cacao">
        Marcar como entregado no sella la tarjeta del cliente.
      </p>
    </div>
  )
}
