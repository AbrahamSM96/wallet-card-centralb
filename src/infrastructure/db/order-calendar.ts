import { summarizeOrderItems } from '@/domain/orders/calendar-sync'
import type { OrderWithRelations } from '@/domain/orders/types'
import type { CalendarOrder } from '@/domain/orders/views'
import { db } from '@/infrastructure/db/client'
import {
  integrationStatus,
  orderItems,
  orderPayments,
  orders,
} from '@/infrastructure/db/schema'
import { addIsoDays } from '@/lib/order-dates'
import {
  and,
  asc,
  between,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm'

/** Only recent deliveries are backfilled into the calendar. */
const BACKFILL_DAYS = 30

export type CalendarStatusPatch = {
  lastError?: string | null
  lastSyncAt?: Date
  lastSyncCount?: number
}

/**
 * Lists confirmed and delivered orders in a delivery-date window.
 *
 * Uses the `(status, delivery_date)` index, then loads the lines of the
 * orders found for the short product summary.
 *
 * @param range - Inclusive date window in YYYY-MM-DD form.
 * @param range.from - First day.
 * @param range.to - Last day.
 */
export async function listCalendarOrders(range: {
  from: string
  to: string
}): Promise<CalendarOrder[]> {
  const rows = await db
    .select({
      contactName: orders.contactName,
      deliveryDate: orders.deliveryDate,
      deliveryTime: orders.deliveryTime,
      id: orders.id,
      orderNumber: orders.orderNumber,
      status: orders.status,
    })
    .from(orders)
    .where(
      and(
        inArray(orders.status, ['confirmed', 'delivered']),
        between(orders.deliveryDate, range.from, range.to)
      )
    )
    .orderBy(asc(orders.deliveryDate), asc(orders.orderNumber))
  if (rows.length === 0) return []

  const items = await db
    .select({
      name: orderItems.name,
      orderId: orderItems.orderId,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(
      inArray(
        orderItems.orderId,
        rows.map((row) => row.id)
      )
    )
    .orderBy(asc(orderItems.position))

  return rows.flatMap((row): CalendarOrder[] => {
    if (row.status !== 'confirmed' && row.status !== 'delivered') return []
    return [
      {
        contactName: row.contactName,
        deliveryDate: row.deliveryDate,
        deliveryTime: row.deliveryTime,
        id: row.id,
        itemsSummary: summarizeOrderItems(
          items.filter((item) => item.orderId === row.id)
        ),
        orderNumber: row.orderNumber,
        status: row.status,
      },
    ]
  })
}

/**
 * Lists confirmed orders whose delivery date already passed, from any month,
 * so the calendar can flag them wherever the user is looking.
 *
 * @param today - Today's date in YYYY-MM-DD form.
 */
export async function listOverdueOrders(
  today: string
): Promise<CalendarOrder[]> {
  const rows = await db
    .select({
      contactName: orders.contactName,
      deliveryDate: orders.deliveryDate,
      deliveryTime: orders.deliveryTime,
      id: orders.id,
      orderNumber: orders.orderNumber,
    })
    .from(orders)
    .where(and(eq(orders.status, 'confirmed'), lt(orders.deliveryDate, today)))
    .orderBy(asc(orders.deliveryDate), asc(orders.orderNumber))
  return rows.map((row) => ({
    ...row,
    itemsSummary: '',
    status: 'confirmed' as const,
  }))
}

/**
 * Loads an order with lines and payments for the event builder.
 *
 * @param orderId - Order identifier.
 */
export async function loadOrderForCalendar(
  orderId: string
): Promise<OrderWithRelations | null> {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1)
  const order = rows[0]
  if (!order) return null

  const [items, payments] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId))
      .orderBy(asc(orderItems.position)),
    db.select().from(orderPayments).where(eq(orderPayments.orderId, orderId)),
  ])
  return { ...order, items, payments }
}

/**
 * Stores the outcome of a sync without touching `updated_at`.
 *
 * `orders.updated_at` has an `$onUpdate` hook; writing the column back to
 * itself overrides it, so a sync never makes the order look edited again.
 *
 * @param orderId - Order identifier.
 * @param values - New event id (null after a delete) and sync instant.
 * @param values.calendarSyncedAt - Instant the sync started.
 * @param values.googleEventId - Event id, or null when there is none.
 */
export async function saveCalendarSync(
  orderId: string,
  values: { calendarSyncedAt: Date; googleEventId: string | null }
): Promise<void> {
  await db
    .update(orders)
    .set({ ...values, updatedAt: sql`${orders.updatedAt}` })
    .where(eq(orders.id, orderId))
}

/**
 * Lists orders whose calendar event is stale, oldest delivery first.
 *
 * Sales delivered within the last 30 days (or later) need an event when they
 * were never synced or changed after the last sync; cancelled orders and
 * quotes need a delete while they still hold an event id.
 *
 * @param today - Today's date in YYYY-MM-DD form.
 * @param limit - Maximum number of orders to return.
 */
export async function listOrderIdsNeedingCalendarSync(
  today: string,
  limit: number
): Promise<string[]> {
  const rows = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      or(
        and(
          inArray(orders.status, ['confirmed', 'delivered']),
          gte(orders.deliveryDate, addIsoDays(today, -BACKFILL_DAYS)),
          or(
            isNull(orders.calendarSyncedAt),
            lt(orders.calendarSyncedAt, orders.updatedAt)
          )
        ),
        and(
          inArray(orders.status, ['cancelled', 'quote']),
          isNotNull(orders.googleEventId)
        )
      )
    )
    .orderBy(asc(orders.deliveryDate), asc(orders.orderNumber))
    .limit(limit)
  return rows.map((row) => row.id)
}

/**
 * Upserts the `google_calendar` integration status row.
 *
 * @param patch - Columns to change; omitted ones keep their value.
 */
export async function recordCalendarStatus(
  patch: CalendarStatusPatch
): Promise<void> {
  await db
    .insert(integrationStatus)
    .values({ key: 'google_calendar', ...patch })
    .onConflictDoUpdate({ set: patch, target: integrationStatus.key })
}

/** Reads the `google_calendar` integration status row. */
export async function readCalendarStatus(): Promise<{
  lastError: string | null
  lastSyncAt: Date | null
  lastSyncCount: number
} | null> {
  const rows = await db
    .select({
      lastError: integrationStatus.lastError,
      lastSyncAt: integrationStatus.lastSyncAt,
      lastSyncCount: integrationStatus.lastSyncCount,
    })
    .from(integrationStatus)
    .where(eq(integrationStatus.key, 'google_calendar'))
    .limit(1)
  return rows[0] ?? null
}
