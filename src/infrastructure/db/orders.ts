import {
  type OrderListFilters,
  statusesForFilter,
} from '@/domain/orders/filters'
import {
  calculateOrderTotals,
  isEditable,
  isReadyToStamp,
  nextStatuses,
  orderStampStatus,
} from '@/domain/orders/order'
import { phoneMatchKey } from '@/domain/orders/phone'
import type { Order, OrderItem, OrderPayment } from '@/domain/orders/types'
import type {
  OrderCustomerOption,
  OrderDetail,
  OrderDetailItem,
  OrderListRow,
} from '@/domain/orders/views'
import { db } from '@/infrastructure/db/client'
import { drizzleProductSnapshotProvider } from '@/infrastructure/db/order-product-snapshots'
import {
  cards,
  customers,
  orderItems,
  orderPayments,
  orders,
} from '@/infrastructure/db/schema'
import { normalizeCustomerSearch } from '@/lib/customer-search'
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  ne,
  or,
  sql,
  type SQL,
} from 'drizzle-orm'

const LIST_LIMIT = 300
const CUSTOMER_ORDERS_LIMIT = 20
const CUSTOMER_OPTIONS_LIMIT = 10

// Columns are qualified by hand: Drizzle drops table names in single-table
// selects, which made `customer_id = customer_id` match any card.
const hasActiveCardSql = sql<boolean>`exists (
  select 1 from ${cards}
  where "cards"."customer_id" = "orders"."customer_id" and "cards"."status" <> 'voided'
)`

/**
 * Lists orders for the panel with totals, stamp state and filters.
 *
 * With `readyToStamp` the status filter is ignored (only delivered orders
 * can be ready).
 *
 * @param filters - Parsed list filters.
 */
export async function listOrders(
  filters: OrderListFilters
): Promise<OrderListRow[]> {
  const conditions: SQL[] = []
  const statuses = filters.readyToStamp
    ? (['delivered'] as const)
    : statusesForFilter(filters.status)

  if (statuses) conditions.push(inArray(orders.status, [...statuses]))
  if (filters.channel) conditions.push(eq(orders.channel, filters.channel))
  if (filters.deliveryFrom) {
    conditions.push(gte(orders.deliveryDate, filters.deliveryFrom))
  }
  if (filters.deliveryTo) {
    conditions.push(lte(orders.deliveryDate, filters.deliveryTo))
  }
  if (filters.readyToStamp) conditions.push(readyToStampCondition())

  const query = filters.query.trim()
  if (query) {
    const { escapedQuery, phoneDigits } = normalizeCustomerSearch(query)
    const pattern = `%${escapedQuery}%`
    const search = or(
      ilike(orders.orderNumber, pattern),
      ilike(orders.contactName, pattern),
      ilike(orders.contactPhone, pattern),
      phoneDigits
        ? ilike(
            sql<string>`regexp_replace(coalesce(${orders.contactPhone}, ''), '[^0-9]', '', 'g')`,
            `%${phoneDigits}%`
          )
        : undefined
    )
    if (search) conditions.push(search)
  }

  const upcoming =
    statuses !== null &&
    statuses.every((status) => status === 'quote' || status === 'confirmed')

  return loadRows(
    conditions.length > 0 ? and(...conditions) : undefined,
    upcoming
      ? [asc(orders.deliveryDate), asc(orders.createdAt)]
      : [desc(orders.deliveryDate), desc(orders.createdAt)],
    LIST_LIMIT
  )
}

/**
 * Counts delivered orders still waiting for their manual stamp.
 */
export async function countReadyToStamp(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders)
    .where(readyToStampCondition())
  return rows[0]?.count ?? 0
}

/**
 * Lists the latest orders of one customer, newest first.
 *
 * @param customerId - Customer identifier.
 */
export async function listCustomerOrders(
  customerId: string
): Promise<OrderListRow[]> {
  return loadRows(
    eq(orders.customerId, customerId),
    [desc(orders.createdAt)],
    CUSTOMER_ORDERS_LIMIT
  )
}

/**
 * Loads one order with lines, payments, totals, customer and stamp state.
 *
 * @param orderId - Order identifier.
 */
export async function getOrderDetail(
  orderId: string
): Promise<OrderDetail | null> {
  const rows = await db
    .select({ hasActiveCard: hasActiveCardSql, order: orders })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1)
  const row = rows[0]
  if (!row) return null

  const [rawItems, payments, customerRows] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.position)),
    db
      .select()
      .from(orderPayments)
      .where(eq(orderPayments.orderId, orderId))
      .orderBy(asc(orderPayments.paidAt), asc(orderPayments.createdAt)),
    row.order.customerId
      ? db
          .select({
            activeCardId: cards.id,
            id: customers.id,
            isDraft: sql<boolean>`${customers.registrationSource} = 'order' and ${cards.id} is null`,
            name: customers.name,
            phone: customers.phone,
            stampCount: cards.stampCount,
          })
          .from(customers)
          .leftJoin(
            cards,
            and(eq(cards.customerId, customers.id), ne(cards.status, 'voided'))
          )
          .where(eq(customers.id, row.order.customerId))
          .limit(1)
      : Promise.resolve([]),
  ])

  const { order } = row
  // The resolved cost (recipe or manual), same source as new-order snapshots.
  const snapshots = await drizzleProductSnapshotProvider.getSnapshots([
    ...new Set(
      rawItems.flatMap((item) => (item.productId ? [item.productId] : []))
    ),
  ])
  const items = rawItems.map((item): OrderDetailItem => ({
    ...item,
    currentProductCostCents: item.productId
      ? (snapshots.get(item.productId)?.costCents ?? null)
      : null,
  }))
  return {
    customer: customerRows[0] ?? null,
    editable: isEditable(order.status),
    nextStatuses: [...nextStatuses(order.status)],
    order: { ...order, items, payments },
    readyToStamp: isReadyToStamp(
      order.status,
      order.stampedAt,
      row.hasActiveCard
    ),
    stampStatus: orderStampStatus(
      order.status,
      order.stampedAt,
      row.hasActiveCard
    ),
    totals: totalsOf(order, items, payments),
  }
}

/**
 * Searches customers for the order form's customer picker.
 *
 * @param query - Name or phone fragment; blank returns no results.
 */
export async function searchOrderCustomers(
  query: string
): Promise<OrderCustomerOption[]> {
  const trimmed = query.trim()
  if (!trimmed) return []

  const { escapedQuery, phoneDigits } = normalizeCustomerSearch(trimmed)
  const pattern = `%${escapedQuery}%`
  const rows = await db
    .select({
      cardId: cards.id,
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
    })
    .from(customers)
    .leftJoin(
      cards,
      and(eq(cards.customerId, customers.id), ne(cards.status, 'voided'))
    )
    .where(
      and(
        isNull(customers.deactivatedAt),
        or(
          ilike(customers.name, pattern),
          ilike(customers.phone, pattern),
          phoneDigits
            ? ilike(
                sql<string>`regexp_replace(${customers.phone}, '[^0-9]', '', 'g')`,
                `%${phoneDigits}%`
              )
            : undefined
        )
      )
    )
    .orderBy(customers.name)
    .limit(CUSTOMER_OPTIONS_LIMIT)

  return rows.map((row) => ({
    hasActiveCard: row.cardId !== null,
    id: row.id,
    name: row.name,
    phone: row.phone,
  }))
}

/**
 * Finds the customer id whose phone matches, for form hints.
 *
 * @param phone - Phone typed in the form.
 */
export async function findCustomerIdByPhone(
  phone: string
): Promise<string | null> {
  const key = phoneMatchKey(phone)
  if (!key) return null
  const rows = await db
    .select({ id: customers.id })
    .from(customers)
    .where(
      sql`right(regexp_replace(${customers.phone}, '[^0-9]', '', 'g'), 10) = ${key}`
    )
    .limit(1)
  return rows[0]?.id ?? null
}

/**
 * Links every order without customer whose contact phone matches, so a
 * customer registered after ordering sees their earlier orders.
 *
 * @param customerId - Newly registered customer.
 * @param phone - Their phone.
 * @returns How many orders were linked.
 */
export async function linkOrphanOrdersByPhone(
  customerId: string,
  phone: string
): Promise<number> {
  const key = phoneMatchKey(phone)
  if (!key) return 0
  const linked = await db
    .update(orders)
    .set({ customerId })
    .where(
      and(
        isNull(orders.customerId),
        sql`right(regexp_replace(${orders.contactPhone}, '[^0-9]', '', 'g'), 10) = ${key}`
      )
    )
    .returning({ id: orders.id })
  return linked.length
}

/** SQL condition for "delivered, unstamped, customer with active card". */
function readyToStampCondition(): SQL {
  return sql`${orders.status} = 'delivered' and ${orders.stampedAt} is null and ${orders.customerId} is not null and ${hasActiveCardSql}`
}

/**
 * Computes totals from persisted rows.
 *
 * @param order - Order row.
 * @param items - Its lines.
 * @param payments - Its payments.
 */
function totalsOf(
  order: Order,
  items: OrderItem[],
  payments: OrderPayment[]
): ReturnType<typeof calculateOrderTotals> {
  return calculateOrderTotals({
    discountCents: order.discountCents,
    items,
    payments,
    shippingChargedCents: order.shippingChargedCents,
    shippingCostCents: order.shippingCostCents,
  })
}

/**
 * Loads list rows (orders plus lines and payments) for a condition.
 *
 * @param where - Optional SQL condition.
 * @param order - Order-by clauses.
 * @param limit - Maximum rows.
 */
async function loadRows(
  where: SQL | undefined,
  order: SQL[],
  limit: number
): Promise<OrderListRow[]> {
  const rows = await db
    .select({ hasActiveCard: hasActiveCardSql, order: orders })
    .from(orders)
    .where(where)
    .orderBy(...order)
    .limit(limit)
  if (rows.length === 0) return []

  const ids = rows.map((row) => row.order.id)
  const [items, payments] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, ids))
      .orderBy(asc(orderItems.position)),
    db.select().from(orderPayments).where(inArray(orderPayments.orderId, ids)),
  ])

  return rows.map(({ hasActiveCard, order: row }): OrderListRow => {
    const rowItems = items.filter((item) => item.orderId === row.id)
    const totals = totalsOf(
      row,
      rowItems,
      payments.filter((payment) => payment.orderId === row.id)
    )
    return {
      channel: row.channel,
      contactName: row.contactName,
      contactPhone: row.contactPhone,
      customerId: row.customerId,
      deliveryDate: row.deliveryDate,
      deliveryTime: row.deliveryTime,
      fulfillment: row.fulfillment,
      id: row.id,
      itemCount: rowItems.reduce((sum, item) => sum + item.quantity, 0),
      itemsSummary: rowItems
        .map((item) => `${item.quantity}× ${item.name}`)
        .join(', '),
      orderNumber: row.orderNumber,
      paidCents: totals.paidCents,
      pendingCents: totals.pendingCents,
      readyToStamp: isReadyToStamp(row.status, row.stampedAt, hasActiveCard),
      stampStatus: orderStampStatus(row.status, row.stampedAt, hasActiveCard),
      status: row.status,
      totalCents: totals.totalCents,
    }
  })
}
