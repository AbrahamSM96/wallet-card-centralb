export const ORDER_CHANNELS = [
  'whatsapp',
  'instagram',
  'facebook',
  'web',
  'in_person',
] as const
export type OrderChannel = (typeof ORDER_CHANNELS)[number]

export const ORDER_STATUSES = [
  'quote',
  'confirmed',
  'delivered',
  'cancelled',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ORDER_FULFILLMENTS = ['pickup', 'delivery'] as const
export type OrderFulfillment = (typeof ORDER_FULFILLMENTS)[number]

export const PAYMENT_METHODS = ['cash', 'transfer', 'card'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_KINDS = ['deposit', 'balance'] as const
export type PaymentKind = (typeof PAYMENT_KINDS)[number]

/** Statuses an order can be created in (cancelled makes no sense at creation). */
export const INITIAL_ORDER_STATUSES = [
  'quote',
  'confirmed',
  'delivered',
] as const
export type InitialOrderStatus = (typeof INITIAL_ORDER_STATUSES)[number]

export const ORDER_CHANNEL_LABELS: Record<OrderChannel, string> = {
  facebook: 'Facebook',
  in_person: 'En persona',
  instagram: 'Instagram',
  web: 'Web',
  whatsapp: 'WhatsApp',
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  cancelled: 'Cancelado',
  confirmed: 'Confirmado',
  delivered: 'Entregado',
  quote: 'Cotización',
}

export const ORDER_FULFILLMENT_LABELS: Record<OrderFulfillment, string> = {
  delivery: 'Entrega a domicilio',
  pickup: 'Recoger en tienda',
}

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  card: 'Tarjeta',
  cash: 'Efectivo',
  transfer: 'Transferencia',
}

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  balance: 'Pago',
  deposit: 'Anticipo',
}

/** Free-form details of a custom line (cakes, breakfasts). */
export type OrderItemAttributes = {
  filling?: string
  flavor?: string
  notes?: string
  servings?: number
  theme?: string
}

export type OrderItem = {
  attributes: OrderItemAttributes | null
  id: string
  name: string
  orderId: string
  position: number
  productId: string | null
  quantity: number
  unitCostCents: number | null
  unitPriceCents: number
}

export type OrderPayment = {
  amountCents: number
  createdAt: Date
  createdByAdminId: string | null
  id: string
  kind: PaymentKind
  method: PaymentMethod
  orderId: string
  paidAt: Date
}

export type Order = {
  address: string | null
  calendarSyncedAt: Date | null
  cancelledAt: Date | null
  channel: OrderChannel
  confirmedAt: Date | null
  contactName: string
  contactPhone: string | null
  createdAt: Date
  createdByAdminId: string | null
  customerId: string | null
  deliveredAt: Date | null
  deliveryDate: string
  deliveryTime: string | null
  discountCents: number
  fulfillment: OrderFulfillment
  googleEventId: string | null
  id: string
  notes: string | null
  orderNumber: string
  shippingChargedCents: number
  shippingCostCents: number
  sourceText: string | null
  stampedAt: Date | null
  status: OrderStatus
  updatedAt: Date
  zone: string | null
}

/** An order together with its lines and payments. */
export type OrderWithRelations = Order & {
  items: OrderItem[]
  payments: OrderPayment[]
}

export type OrderTotals = {
  costCents: number | null
  discountCents: number
  paidCents: number
  pendingCents: number
  profitCents: number | null
  shippingChargedCents: number
  subtotalCents: number
  totalCents: number
}

/** What the detail page shows about the loyalty stamp of an order. */
export type OrderStampStatus = 'no_card' | 'not_delivered' | 'ready' | 'stamped'
