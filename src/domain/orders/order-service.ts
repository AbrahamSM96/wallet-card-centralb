import { LoyaltyError } from '@/domain/loyalty/errors'
import type { AddStampInput } from '@/domain/loyalty/loyalty-service'
import { normalizeMexicanPhone } from '@/lib/claim-delivery'

import { OrderError } from './errors'
import {
  acceptsPayments,
  calculateOrderTotals,
  canTransition,
  type CreateOrderInput,
  discountExceedsSubtotal,
  isEditable,
  MAX_ORDER_AMOUNT_CENTS,
  type OrderItemInput,
  type OrderWriteInput,
  type PaymentInput,
} from './order'
import { phoneMatchKey } from './phone'
import type {
  NewOrderItem,
  OrderCustomer,
  OrderRepositories,
  OrderUnitOfWork,
  ProductSnapshot,
  ProductSnapshotProvider,
} from './repositories'
import type {
  OrderItem,
  OrderPayment,
  OrderStatus,
  OrderWithRelations,
} from './types'

/** The slice of `LoyaltyService` the order flow depends on. */
export interface OrderStampPort {
  addStamp(input: AddStampInput): Promise<unknown>
}

export type CreateOrderResult = {
  customerId: string | null
  id: string
  orderNumber: string
}

export type UpdateOrderResult = {
  customerId: string | null
  id: string
  orderNumber: string
}

export type UpdateItemCostInput = {
  adminId?: string
  itemId: string
  orderId: string
  unitCostCents: number | null
}

export type ChangeStatusResult = {
  customerId: string | null
  orderNumber: string
  status: OrderStatus
}

const DRAFT_CUSTOMER_NAME = 'Cliente sin nombre'

type OrderServiceDependencies = {
  catalog: ProductSnapshotProvider
  loyalty: OrderStampPort
  now?: () => Date
  unitOfWork: OrderUnitOfWork
}

type ResolvedContact = {
  contactName: string
  contactPhone: string | null
  customerId: string | null
}

/** Facade for creating, editing, paying and delivering orders. */
export class OrderService {
  readonly #catalog: ProductSnapshotProvider
  readonly #loyalty: OrderStampPort
  readonly #now: () => Date
  readonly #unitOfWork: OrderUnitOfWork

  /**
   * Creates the order facade with replaceable ports.
   *
   * @param dependencies - Collaborators used by all order operations.
   * @param dependencies.catalog - Catalog snapshot provider (price and cost).
   * @param dependencies.loyalty - Stamp port implemented by `LoyaltyService`.
   * @param dependencies.now - Clock, replaceable in tests.
   * @param dependencies.unitOfWork - Transaction boundary and repositories.
   */
  constructor({ catalog, loyalty, now, unitOfWork }: OrderServiceDependencies) {
    this.#catalog = catalog
    this.#loyalty = loyalty
    this.#now = now ?? ((): Date => new Date())
    this.#unitOfWork = unitOfWork
  }

  /**
   * Creates an order, snapshotting catalog prices and costs.
   *
   * Stamping is manual: see `stampOrder`.
   *
   * @param input - Validated order form.
   * @param adminId - Administrator creating the order.
   */
  async createOrder(
    input: CreateOrderInput,
    adminId: string
  ): Promise<CreateOrderResult> {
    const snapshots = await this.#catalog.getSnapshots(productIds(input.items))
    const items = buildItems(input.items, snapshots, [])
    assertDiscount(input, items)

    const now = this.#now()
    const created = await this.#unitOfWork.runInTransaction(
      async (repositories) => {
        const contact = await resolveContact(repositories, input, input.status)
        const orderNumber = await repositories.orders.nextOrderNumber()
        return repositories.orders.create(
          {
            address: input.address,
            calendarSyncedAt: null,
            cancelledAt: null,
            channel: input.channel,
            confirmedAt: input.status === 'quote' ? null : now,
            contactName: contact.contactName,
            contactPhone: contact.contactPhone,
            createdByAdminId: adminId,
            customerId: contact.customerId,
            deliveredAt: input.status === 'delivered' ? now : null,
            deliveryDate: input.deliveryDate,
            deliveryTime: input.deliveryTime,
            discountCents: input.discountCents,
            fulfillment: input.fulfillment,
            googleEventId: null,
            notes: input.notes,
            orderNumber,
            shippingChargedCents: input.shippingChargedCents,
            shippingCostCents: input.shippingCostCents,
            sourceText: input.sourceText,
            stampedAt: null,
            status: input.status,
            zone: input.zone,
          },
          items,
          input.initialPayment
            ? [toNewPayment(input.initialPayment, adminId, now)]
            : []
        )
      }
    )

    return {
      customerId: created.customerId,
      id: created.id,
      orderNumber: created.orderNumber,
    }
  }

  /**
   * Replaces lines, contact, shipping, discount and delivery of an open order.
   *
   * Lines whose product was already in the order keep their saved snapshot.
   *
   * @param orderId - Order identifier.
   * @param input - Validated order form.
   */
  async updateOrder(
    orderId: string,
    input: OrderWriteInput
  ): Promise<UpdateOrderResult> {
    const snapshots = await this.#catalog.getSnapshots(productIds(input.items))

    return this.#unitOfWork.runInTransaction(async (repositories) => {
      const order = await requireOrder(repositories, orderId)
      if (!isEditable(order.status)) {
        throw new OrderError(
          'ORDER_NOT_EDITABLE',
          `Order in status ${order.status} cannot be edited`
        )
      }

      const items = buildItems(input.items, snapshots, order.items)
      assertDiscount(input, items)
      const contact = await resolveContact(repositories, input, order.status)

      await repositories.orders.update(orderId, {
        address: input.address,
        channel: input.channel,
        contactName: contact.contactName,
        contactPhone: contact.contactPhone,
        customerId: contact.customerId,
        deliveryDate: input.deliveryDate,
        deliveryTime: input.deliveryTime,
        discountCents: input.discountCents,
        fulfillment: input.fulfillment,
        notes: input.notes,
        shippingChargedCents: input.shippingChargedCents,
        shippingCostCents: input.shippingCostCents,
        zone: input.zone,
      })
      await repositories.orders.replaceItems(orderId, items)

      return {
        customerId: contact.customerId,
        id: order.id,
        orderNumber: order.orderNumber,
      }
    })
  }

  /**
   * Moves an order along quote, confirmed, delivered or to cancelled.
   *
   * Confirming an order without customer links one by phone, creating a
   * draft customer when nobody owns that phone yet.
   *
   * @param orderId - Order identifier.
   * @param target - Requested status.
   */
  async changeStatus(
    orderId: string,
    target: OrderStatus
  ): Promise<ChangeStatusResult> {
    const now = this.#now()
    return this.#unitOfWork.runInTransaction(async (repositories) => {
      const current = await requireOrder(repositories, orderId)
      if (!canTransition(current.status, target)) {
        throw new OrderError(
          'INVALID_TRANSITION',
          `Cannot move order from ${current.status} to ${target}`
        )
      }

      const customer =
        current.customerId === null
          ? await matchCustomer(
              repositories,
              current.contactName,
              current.contactPhone,
              needsCustomer(target)
            )
          : null
      const customerId = customer?.id ?? current.customerId

      await repositories.orders.update(orderId, {
        cancelledAt: target === 'cancelled' ? now : current.cancelledAt,
        confirmedAt: target === 'confirmed' ? now : current.confirmedAt,
        customerId,
        deliveredAt: target === 'delivered' ? now : current.deliveredAt,
        status: target,
      })
      return {
        customerId,
        orderNumber: current.orderNumber,
        status: target,
      }
    })
  }

  /**
   * Links a confirmed or delivered order that has no customer, creating a
   * draft customer when needed. Used by the one-time backfill script.
   *
   * @param orderId - Order identifier.
   * @returns The linked customer, or null when the order keeps none.
   */
  async linkCustomer(orderId: string): Promise<OrderCustomer | null> {
    return this.#unitOfWork.runInTransaction(async (repositories) => {
      const order = await requireOrder(repositories, orderId)
      if (order.customerId !== null || !needsCustomer(order.status)) return null

      const customer = await matchCustomer(
        repositories,
        order.contactName,
        order.contactPhone,
        true
      )
      if (customer) {
        await repositories.orders.update(orderId, { customerId: customer.id })
      }
      return customer
    })
  }

  /**
   * Records a payment on any order that is not cancelled.
   *
   * @param orderId - Order identifier.
   * @param input - Validated payment.
   * @param adminId - Administrator recording the payment.
   */
  async addPayment(
    orderId: string,
    input: PaymentInput,
    adminId: string
  ): Promise<OrderPayment> {
    const now = this.#now()
    return this.#unitOfWork.runInTransaction(async (repositories) => {
      const order = await requireOrder(repositories, orderId)
      assertPayable(order.status)
      return repositories.orders.addPayment(
        orderId,
        toNewPayment(input, adminId, now)
      )
    })
  }

  /**
   * Deletes a mistaken payment (not allowed once the order is cancelled).
   *
   * @param orderId - Order identifier.
   * @param paymentId - Payment identifier.
   */
  async deletePayment(orderId: string, paymentId: string): Promise<void> {
    await this.#unitOfWork.runInTransaction(async (repositories) => {
      const order = await requireOrder(repositories, orderId)
      assertPayable(order.status)
      const deleted = await repositories.orders.deletePayment(
        orderId,
        paymentId
      )
      if (!deleted) {
        throw new OrderError('PAYMENT_NOT_FOUND', 'Payment does not exist')
      }
    })
  }

  /**
   * Edits the notes, which stay editable in every status.
   *
   * @param orderId - Order identifier.
   * @param notes - New notes, or null to clear them.
   */
  async updateNotes(orderId: string, notes: string | null): Promise<void> {
    await this.#unitOfWork.runInTransaction(async (repositories) => {
      await requireOrder(repositories, orderId)
      await repositories.orders.update(orderId, { notes })
    })
  }

  /**
   * Corrects the saved unit cost of one line, in any status except cancelled.
   *
   * A cost is a snapshot that can be wrong, so it stays editable even after
   * delivery. `null` clears it (the line counts as having no cost).
   *
   * @param input - Order, line and new unit cost.
   * @param input.orderId - Order identifier.
   * @param input.itemId - Line identifier.
   * @param input.unitCostCents - New unit cost in cents, or null to clear it.
   */
  async updateItemCost(input: UpdateItemCostInput): Promise<void> {
    const { itemId, orderId, unitCostCents } = input
    if (
      unitCostCents !== null &&
      (!Number.isInteger(unitCostCents) ||
        unitCostCents < 0 ||
        unitCostCents > MAX_ORDER_AMOUNT_CENTS)
    ) {
      throw new RangeError('Unit cost is out of range')
    }

    await this.#unitOfWork.runInTransaction(async (repositories) => {
      const order = await requireOrder(repositories, orderId)
      if (order.status === 'cancelled') {
        throw new OrderError(
          'ORDER_CANCELLED',
          'Cancelled orders take no cost changes'
        )
      }
      const updated = await repositories.orders.updateItemCost(
        orderId,
        itemId,
        unitCostCents
      )
      if (!updated) {
        throw new OrderError('ITEM_NOT_FOUND', 'Order line does not exist')
      }
    })
  }

  /**
   * Stamps the customer's card for a delivered order (manual, admin-driven).
   *
   * A duplicate ledger entry counts as success and still records `stampedAt`.
   *
   * @param orderId - Order identifier.
   * @param adminId - Administrator stamping the order.
   */
  async stampOrder(
    orderId: string,
    adminId: string
  ): Promise<{ customerId: string; orderNumber: string }> {
    const { cardId, order } = await this.#unitOfWork.runInTransaction(
      async (repositories) => {
        const found = await requireOrder(repositories, orderId)
        if (found.status !== 'delivered') {
          throw new OrderError(
            'STAMP_NOT_APPLICABLE',
            'Only delivered orders can be stamped'
          )
        }
        const id = found.customerId
          ? await repositories.customers.findActiveCardId(found.customerId)
          : null
        return { cardId: id, order: found }
      }
    )
    const customerId = order.customerId
    if (!customerId || !cardId) {
      throw new OrderError(
        'NO_ACTIVE_CARD',
        'The order has no customer with an active card'
      )
    }

    if (!order.stampedAt) {
      try {
        await this.#loyalty.addStamp({
          adminId,
          cardId,
          orderNumber: order.orderNumber,
          source: 'order',
        })
      } catch (error) {
        if (error instanceof LoyaltyError) {
          if (error.code === 'CARD_NOT_FOUND' || error.code === 'CARD_VOIDED') {
            throw new OrderError('NO_ACTIVE_CARD', 'The card is not active')
          }
          // A duplicate means the ledger already holds this order: success.
          if (error.code !== 'DUPLICATE_ORDER') throw error
        } else {
          throw error
        }
      }

      const stampedAt = this.#now()
      await this.#unitOfWork.runInTransaction((repositories) =>
        repositories.orders.update(orderId, { stampedAt })
      )
    }
    return { customerId, orderNumber: order.orderNumber }
  }
}

/**
 * Loads an order or fails with a stable code.
 *
 * @param repositories - Transaction-scoped repositories.
 * @param orderId - Order identifier.
 */
async function requireOrder(
  repositories: OrderRepositories,
  orderId: string
): Promise<OrderWithRelations> {
  const order = await repositories.orders.findByIdForUpdate(orderId)
  if (!order) throw new OrderError('ORDER_NOT_FOUND', 'Order does not exist')
  return order
}

/**
 * Rejects payment changes on cancelled orders.
 *
 * @param status - Current order status.
 */
function assertPayable(status: OrderStatus): void {
  if (!acceptsPayments(status)) {
    throw new OrderError('ORDER_CANCELLED', 'Cancelled orders take no payments')
  }
}

/**
 * Rejects a discount larger than the subtotal.
 *
 * @param input - Order form with the discount.
 * @param items - Final lines.
 */
function assertDiscount(
  input: Pick<OrderWriteInput, 'discountCents'>,
  items: NewOrderItem[]
): void {
  const { subtotalCents } = calculateOrderTotals({
    discountCents: 0,
    items,
    payments: [],
    shippingChargedCents: 0,
    shippingCostCents: 0,
  })
  if (discountExceedsSubtotal(input.discountCents, subtotalCents)) {
    throw new OrderError(
      'DISCOUNT_EXCEEDS_SUBTOTAL',
      'Discount is larger than the subtotal'
    )
  }
}

/**
 * Lists the catalog ids referenced by the form lines.
 *
 * @param items - Form lines.
 */
function productIds(items: OrderItemInput[]): string[] {
  return [
    ...new Set(
      items.flatMap((item) => (item.productId ? [item.productId] : []))
    ),
  ]
}

/**
 * Turns form lines into persisted lines with price and cost snapshots.
 *
 * @param inputs - Form lines.
 * @param snapshots - Current catalog data.
 * @param existing - Lines already saved (empty when creating).
 */
function buildItems(
  inputs: OrderItemInput[],
  snapshots: Map<string, ProductSnapshot>,
  existing: OrderItem[]
): NewOrderItem[] {
  const unused = [...existing]

  return inputs.map((input, position): NewOrderItem => {
    if (!input.productId) {
      return {
        attributes: input.attributes,
        name: input.name ?? '',
        position,
        productId: null,
        quantity: input.quantity,
        unitCostCents: input.unitCostCents,
        unitPriceCents: input.unitPriceCents ?? 0,
      }
    }

    const previousIndex = unused.findIndex(
      (item) => item.productId === input.productId
    )
    const previous = previousIndex === -1 ? undefined : unused[previousIndex]
    if (previous) {
      unused.splice(previousIndex, 1)
      return {
        attributes: null,
        name: previous.name,
        position,
        productId: input.productId,
        quantity: input.quantity,
        unitCostCents: previous.unitCostCents,
        unitPriceCents: input.unitPriceCents ?? previous.unitPriceCents,
      }
    }

    const snapshot = snapshots.get(input.productId)
    if (!snapshot) {
      throw new OrderError(
        'PRODUCT_NOT_FOUND',
        `Product ${input.productId} does not exist`
      )
    }
    if (!snapshot.active) {
      throw new OrderError(
        'PRODUCT_INACTIVE',
        `Product ${input.productId} is inactive`
      )
    }
    return {
      attributes: null,
      name: snapshot.name,
      position,
      productId: snapshot.id,
      quantity: input.quantity,
      unitCostCents: snapshot.costCents,
      unitPriceCents: input.unitPriceCents ?? snapshot.priceCents,
    }
  })
}

/**
 * Links the order to a customer (explicit or by phone) and snapshots contact.
 *
 * @param repositories - Transaction-scoped repositories.
 * @param input - Order form.
 * @param status - Status the order will have; real sales get a draft customer.
 */
async function resolveContact(
  repositories: OrderRepositories,
  input: Pick<OrderWriteInput, 'contactName' | 'contactPhone' | 'customerId'>,
  status: OrderStatus
): Promise<ResolvedContact> {
  let customer: OrderCustomer | null = null

  if (input.customerId) {
    customer = await repositories.customers.findById(input.customerId)
    if (!customer) {
      throw new OrderError('CUSTOMER_NOT_FOUND', 'Customer does not exist')
    }
  } else {
    customer = await matchCustomer(
      repositories,
      input.contactName,
      input.contactPhone,
      needsCustomer(status)
    )
  }

  return {
    contactName: input.contactName ?? customer?.name ?? '',
    contactPhone: input.contactPhone ?? customer?.phone ?? null,
    customerId: customer?.id ?? null,
  }
}

/**
 * Whether the order is a real sale, so its contact must become a customer.
 *
 * @param status - Order status.
 */
function needsCustomer(status: OrderStatus): boolean {
  return status === 'confirmed' || status === 'delivered'
}

/**
 * Finds the customer that owns the phone, optionally creating a draft one.
 *
 * Without a valid Mexican phone there is no unique key, so no draft is made.
 *
 * @param repositories - Transaction-scoped repositories.
 * @param contactName - Name typed on the order.
 * @param contactPhone - Phone typed on the order.
 * @param createDraft - Whether to create a draft customer when none matches.
 */
async function matchCustomer(
  repositories: OrderRepositories,
  contactName: string | null,
  contactPhone: string | null,
  createDraft: boolean
): Promise<OrderCustomer | null> {
  const key = phoneMatchKey(contactPhone)
  const found = key ? await repositories.customers.findByPhoneKey(key) : null
  if (found || !createDraft) return found

  const phone = normalizeMexicanPhone(contactPhone ?? '')
  if (!phone) return null
  return repositories.customers.createDraft({
    name: contactName?.trim() || DRAFT_CUSTOMER_NAME,
    phone,
  })
}

/**
 * Builds the persisted payment values.
 *
 * @param input - Validated payment.
 * @param adminId - Administrator recording it.
 * @param now - Current time, used when no date was given.
 */
function toNewPayment(
  input: PaymentInput,
  adminId: string,
  now: Date
): {
  amountCents: number
  createdByAdminId: string
  kind: PaymentInput['kind']
  method: PaymentInput['method']
  paidAt: Date
} {
  return {
    amountCents: input.amountCents,
    createdByAdminId: adminId,
    kind: input.kind,
    method: input.method,
    paidAt: input.paidAt ?? now,
  }
}
