import type { CreateOrderInput, PaymentInput } from './order'
import type {
  Order,
  OrderItem,
  OrderPayment,
  OrderWithRelations,
} from './types'

export type NewOrder = Omit<Order, 'createdAt' | 'id' | 'updatedAt'>
export type NewOrderItem = Omit<OrderItem, 'id' | 'orderId'>
export type NewOrderPayment = Omit<OrderPayment, 'createdAt' | 'id' | 'orderId'>

export type OrderPatch = Partial<
  Omit<
    Order,
    | 'createdAt'
    | 'createdByAdminId'
    | 'id'
    | 'orderNumber'
    | 'sourceText'
    | 'updatedAt'
  >
>

export type OrderCustomer = {
  id: string
  name: string
  phone: string
}

export type ProductSnapshot = {
  active: boolean
  /** Resolved cost (recipe or manual); null when unknown or incomplete. */
  costCents: number | null
  id: string
  name: string
  priceCents: number
}

export interface OrderRepository {
  addPayment(orderId: string, input: NewOrderPayment): Promise<OrderPayment>
  create(
    order: NewOrder,
    items: NewOrderItem[],
    payments: NewOrderPayment[]
  ): Promise<OrderWithRelations>
  /** Returns false when the payment does not belong to the order. */
  deletePayment(orderId: string, paymentId: string): Promise<boolean>
  findByIdForUpdate(orderId: string): Promise<OrderWithRelations | null>
  /** Draws the next `order_number_seq` value, already formatted. */
  nextOrderNumber(): Promise<string>
  replaceItems(orderId: string, items: NewOrderItem[]): Promise<void>
  update(orderId: string, patch: OrderPatch): Promise<void>
  /** Returns false when the line does not belong to the order. */
  updateItemCost(
    orderId: string,
    itemId: string,
    unitCostCents: number | null
  ): Promise<boolean>
}

export type NewDraftCustomer = {
  name: string
  /** Canonical `+52XXXXXXXXXX` phone; the unique key of a customer. */
  phone: string
}

export interface OrderCustomerRepository {
  /** Creates a draft customer, or returns the one that already owns the phone. */
  createDraft(input: NewDraftCustomer): Promise<OrderCustomer>
  /** Active or flagged (non-voided) card of the customer. */
  findActiveCardId(customerId: string): Promise<string | null>
  findById(customerId: string): Promise<OrderCustomer | null>
  /** Matches by the last ten digits, see `phoneMatchKey`. */
  findByPhoneKey(phoneKey: string): Promise<OrderCustomer | null>
}

export type OrderRepositories = {
  customers: OrderCustomerRepository
  orders: OrderRepository
}

export interface OrderUnitOfWork {
  runInTransaction<T>(
    work: (repositories: OrderRepositories) => Promise<T>
  ): Promise<T>
}

/** Reads current catalog name, price and resolved cost for snapshots. */
export interface ProductSnapshotProvider {
  getSnapshots(productIds: string[]): Promise<Map<string, ProductSnapshot>>
}

export type { CreateOrderInput, PaymentInput }
