import type {
  OrderChannel,
  OrderFulfillment,
  OrderItem,
  OrderStampStatus,
  OrderStatus,
  OrderTotals,
  OrderWithRelations,
} from './types'

/** One row of the orders list and of the customer's order history. */
export type OrderListRow = {
  channel: OrderChannel
  contactName: string
  contactPhone: string | null
  customerId: string | null
  deliveryDate: string
  deliveryTime: string | null
  fulfillment: OrderFulfillment
  id: string
  itemCount: number
  /** e.g. "2× Caja Mini Brownies 16 pzs, 1× Pastel". */
  itemsSummary: string
  orderNumber: string
  paidCents: number
  pendingCents: number
  /** Delivered, customer with active card, not stamped yet. */
  readyToStamp: boolean
  stampStatus: OrderStampStatus
  status: OrderStatus
  totalCents: number
}

export type OrderDetailCustomer = {
  activeCardId: string | null
  id: string
  /** Auto-created from an order and still without a wallet card. */
  isDraft: boolean
  name: string
  phone: string
  stampCount: number | null
}

/** An order line plus the current catalog cost, for the "use current" action. */
export type OrderDetailItem = OrderItem & {
  /** `products.costCents` today; null for custom lines or unknown cost. */
  currentProductCostCents: number | null
}

export type OrderDetail = {
  customer: OrderDetailCustomer | null
  editable: boolean
  nextStatuses: OrderStatus[]
  order: Omit<OrderWithRelations, 'items'> & { items: OrderDetailItem[] }
  readyToStamp: boolean
  stampStatus: OrderStampStatus
  totals: OrderTotals
}

export type OrderCustomerOption = {
  hasActiveCard: boolean
  id: string
  name: string
  phone: string
}
