import { toSpanishActionError } from '@/app/(admin)/admin/action-errors'
import { OrderError, type OrderErrorCode } from '@/domain/orders/errors'

const ORDER_ERROR_MESSAGES: Record<OrderErrorCode, string> = {
  CUSTOMER_NOT_FOUND: 'No encontramos al cliente.',
  DISCOUNT_EXCEEDS_SUBTOTAL: 'El descuento no puede ser mayor al subtotal.',
  INVALID_TRANSITION: 'Ese cambio de estado no está permitido.',
  ITEM_NOT_FOUND: 'No encontramos el producto en el pedido.',
  NO_ACTIVE_CARD:
    'Este pedido no tiene un cliente con tarjeta activa, no se puede sellar.',
  ORDER_CANCELLED: 'El pedido está cancelado y ya no admite pagos ni costos.',
  ORDER_NOT_EDITABLE:
    'Solo se pueden editar cotizaciones y pedidos confirmados.',
  ORDER_NOT_FOUND: 'No encontramos el pedido.',
  PAYMENT_NOT_FOUND: 'No encontramos el pago.',
  PRODUCT_INACTIVE: 'Uno de los productos está desactivado.',
  PRODUCT_NOT_FOUND: 'Uno de los productos ya no existe en el catálogo.',
  STAMP_NOT_APPLICABLE: 'Solo se pueden sellar pedidos entregados.',
}

/**
 * Converts order and loyalty failures into safe Spanish UI messages.
 *
 * @param error - Unknown application failure.
 */
export function toSpanishOrderError(error: unknown): string {
  if (error instanceof OrderError) return ORDER_ERROR_MESSAGES[error.code]
  return toSpanishActionError(error)
}
