import { Badge } from '@/components/atoms/badge'
import { ORDER_STATUS_LABELS, type OrderStatus } from '@/domain/orders/types'

type OrderStatusBadgeProps = {
  status: OrderStatus
}

const STATUS_TONES = {
  cancelled: 'red',
  confirmed: 'amber',
  delivered: 'green',
  quote: 'stone',
} as const

/**
 * Shows an order status with its semantic color.
 *
 * @param props - Order status.
 * @param props.status - Current order status.
 */
export function OrderStatusBadge({
  status,
}: OrderStatusBadgeProps): React.JSX.Element {
  return (
    <Badge tone={STATUS_TONES[status]}>{ORDER_STATUS_LABELS[status]}</Badge>
  )
}
