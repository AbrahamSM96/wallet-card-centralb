import { formatOrderNumber } from '@/domain/orders/order'
import type {
  NewOrder,
  NewOrderItem,
  NewOrderPayment,
  OrderPatch,
  OrderRepository,
} from '@/domain/orders/repositories'
import type { OrderPayment, OrderWithRelations } from '@/domain/orders/types'
import type { DatabaseExecutor } from '@/infrastructure/db/client'
import { orderItems, orderPayments, orders } from '@/infrastructure/db/schema'
import { and, asc, eq, sql } from 'drizzle-orm'

/** Persists orders, lines and payments through Drizzle. */
export class DrizzleOrderRepository implements OrderRepository {
  readonly #database: DatabaseExecutor

  /**
   * Creates the repository for one database or transaction executor.
   *
   * @param database - Drizzle executor used by every operation.
   */
  constructor(database: DatabaseExecutor) {
    this.#database = database
  }

  /**
   * Inserts a payment for an order.
   *
   * @param orderId - Order identifier.
   * @param input - Payment values.
   */
  async addPayment(
    orderId: string,
    input: NewOrderPayment
  ): Promise<OrderPayment> {
    const rows = await this.#database
      .insert(orderPayments)
      .values({ ...input, orderId })
      .returning()
    const payment = rows[0]
    if (!payment) throw new Error('Payment insert returned no row')
    return payment
  }

  /**
   * Inserts an order with its lines and initial payments.
   *
   * @param order - Order values.
   * @param items - Lines in display order.
   * @param payments - Initial payments.
   */
  async create(
    order: NewOrder,
    items: NewOrderItem[],
    payments: NewOrderPayment[]
  ): Promise<OrderWithRelations> {
    const rows = await this.#database.insert(orders).values(order).returning()
    const created = rows[0]
    if (!created) throw new Error('Order insert returned no row')

    const createdItems =
      items.length > 0
        ? await this.#database
            .insert(orderItems)
            .values(items.map((item) => ({ ...item, orderId: created.id })))
            .returning()
        : []
    const createdPayments =
      payments.length > 0
        ? await this.#database
            .insert(orderPayments)
            .values(
              payments.map((payment) => ({ ...payment, orderId: created.id }))
            )
            .returning()
        : []

    return {
      ...created,
      items: createdItems.toSorted(
        (left, right) => left.position - right.position
      ),
      payments: createdPayments,
    }
  }

  /**
   * Deletes one payment of an order.
   *
   * @param orderId - Order identifier.
   * @param paymentId - Payment identifier.
   */
  async deletePayment(orderId: string, paymentId: string): Promise<boolean> {
    const rows = await this.#database
      .delete(orderPayments)
      .where(
        and(eq(orderPayments.id, paymentId), eq(orderPayments.orderId, orderId))
      )
      .returning({ id: orderPayments.id })
    return rows.length > 0
  }

  /**
   * Locks and loads an order with lines and payments.
   *
   * @param orderId - Order identifier.
   */
  async findByIdForUpdate(orderId: string): Promise<OrderWithRelations | null> {
    const rows = await this.#database
      .select()
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1)
      .for('update')
    const order = rows[0]
    if (!order) return null

    const [items, payments] = await Promise.all([
      this.#database
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId))
        .orderBy(asc(orderItems.position)),
      this.#database
        .select()
        .from(orderPayments)
        .where(eq(orderPayments.orderId, orderId))
        .orderBy(asc(orderPayments.paidAt), asc(orderPayments.createdAt)),
    ])
    return { ...order, items, payments }
  }

  /** Draws the next `order_number_seq` value as `P-000142`. */
  async nextOrderNumber(): Promise<string> {
    const rows = await this.#database.execute<{ value: string }>(
      sql`select nextval('order_number_seq') as value`
    )
    const value = rows[0]?.value
    if (value === undefined) throw new Error('Order sequence returned no value')
    return formatOrderNumber(Number(value))
  }

  /**
   * Replaces every line of an order.
   *
   * @param orderId - Order identifier.
   * @param items - New lines in display order.
   */
  async replaceItems(orderId: string, items: NewOrderItem[]): Promise<void> {
    await this.#database
      .delete(orderItems)
      .where(eq(orderItems.orderId, orderId))
    if (items.length === 0) return
    await this.#database
      .insert(orderItems)
      .values(items.map((item) => ({ ...item, orderId })))
  }

  /**
   * Sets the saved unit cost of one line.
   *
   * @param orderId - Order identifier.
   * @param itemId - Line identifier.
   * @param unitCostCents - New unit cost, or null to clear it.
   * @returns False when the line does not belong to the order.
   */
  async updateItemCost(
    orderId: string,
    itemId: string,
    unitCostCents: number | null
  ): Promise<boolean> {
    const rows = await this.#database
      .update(orderItems)
      .set({ unitCostCents })
      .where(and(eq(orderItems.id, itemId), eq(orderItems.orderId, orderId)))
      .returning({ id: orderItems.id })
    return rows.length > 0
  }

  /**
   * Updates order columns.
   *
   * @param orderId - Order identifier.
   * @param patch - Columns to change.
   */
  async update(orderId: string, patch: OrderPatch): Promise<void> {
    await this.#database.update(orders).set(patch).where(eq(orders.id, orderId))
  }
}
