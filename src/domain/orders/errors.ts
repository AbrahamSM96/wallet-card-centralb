export type OrderErrorCode =
  | 'CUSTOMER_NOT_FOUND'
  | 'DISCOUNT_EXCEEDS_SUBTOTAL'
  | 'INVALID_TRANSITION'
  | 'ITEM_NOT_FOUND'
  | 'NO_ACTIVE_CARD'
  | 'ORDER_CANCELLED'
  | 'ORDER_NOT_EDITABLE'
  | 'ORDER_NOT_FOUND'
  | 'PAYMENT_NOT_FOUND'
  | 'PRODUCT_INACTIVE'
  | 'PRODUCT_NOT_FOUND'
  | 'STAMP_NOT_APPLICABLE'

/** Identifies an expected order-domain failure with a stable code. */
export class OrderError extends Error {
  /**
   * Creates a domain error suitable for translation at an application edge.
   *
   * @param code - Stable machine-readable failure code.
   * @param message - Internal human-readable explanation.
   */
  constructor(
    readonly code: OrderErrorCode,
    message: string
  ) {
    super(message)
    this.name = 'OrderError'
  }
}
