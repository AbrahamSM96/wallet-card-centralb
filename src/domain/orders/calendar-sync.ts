import { formatPesos } from '@/lib/money'

import { calculateOrderTotals } from './order'
import {
  ORDER_FULFILLMENT_LABELS,
  type OrderItem,
  type OrderStatus,
  type OrderWithRelations,
} from './types'

export type CalendarAction = 'create' | 'delete' | 'none' | 'update'

/** When the event happens, in the shop's local time (no zone offset). */
export type CalendarEventTiming =
  | { allDay: true; endDate: string; startDate: string }
  | {
      allDay: false
      /** Local date-time, e.g. `2026-12-24T17:30:00`. */
      end: string
      /** Local date-time, e.g. `2026-12-24T16:30:00`. */
      start: string
    }

/** Provider-neutral calendar event built from an order. */
export type CalendarEvent = {
  description: string
  orderId: string
  summary: string
  timing: CalendarEventTiming
}

/** What the sync needs from a calendar provider (Google today). */
export interface OrderCalendarClient {
  /** Creates an event and returns its provider id. */
  create(event: CalendarEvent): Promise<string>
  /** Deletes an event; an event that is already gone counts as success. */
  remove(eventId: string): Promise<void>
  /** Replaces an event; returns false when it no longer exists. */
  update(eventId: string, event: CalendarEvent): Promise<boolean>
}

const EVENT_DURATION_MINUTES = 60
const MAX_SUMMARY_LENGTH = 120
const MAX_SUMMARY_ITEMS_LENGTH = 70

/**
 * Decides what the calendar needs for an order, from its status alone.
 *
 * Confirmed and delivered orders carry an event; quotes and cancelled orders
 * must not keep one.
 *
 * @param order - Order status and the id of its current event, if any.
 * @param order.googleEventId - Event id stored on the order, or null.
 * @param order.status - Current order status.
 */
export function decideCalendarAction(order: {
  googleEventId: string | null
  status: OrderStatus
}): CalendarAction {
  const hasEvent = order.googleEventId !== null
  if (order.status === 'confirmed' || order.status === 'delivered') {
    return hasEvent ? 'update' : 'create'
  }
  return hasEvent ? 'delete' : 'none'
}

/**
 * Lists the lines as "2× Brownie, 1× Pastel", cut with an ellipsis.
 *
 * @param items - Order lines in display order.
 * @param maxLength - Longest text to return, ellipsis included.
 */
export function summarizeOrderItems(
  items: Pick<OrderItem, 'name' | 'quantity'>[],
  maxLength: number = MAX_SUMMARY_ITEMS_LENGTH
): string {
  const text = items.map((item) => `${item.quantity}× ${item.name}`).join(', ')
  return truncate(text, maxLength)
}

/**
 * Maps an order to a calendar event.
 *
 * With a delivery time the event lasts one hour; without one it is all-day.
 *
 * @param order - Order with lines and payments.
 * @param appUrl - Public base URL of the panel, used for the order link.
 */
export function buildCalendarEvent(
  order: OrderWithRelations,
  appUrl: string
): CalendarEvent {
  const prefix = `${order.orderNumber} · ${order.contactName}`
  const items = summarizeOrderItems(order.items)
  const summary = truncate(
    items ? `${prefix} · ${items}` : prefix,
    MAX_SUMMARY_LENGTH
  )

  return {
    description: buildDescription(order, appUrl),
    orderId: order.id,
    summary,
    timing: buildTiming(order.deliveryDate, order.deliveryTime),
  }
}

/**
 * Builds the event start and end from the delivery date and optional time.
 *
 * @param date - Delivery date in YYYY-MM-DD form.
 * @param time - Delivery time in HH:MM form, or null for an all-day event.
 */
function buildTiming(date: string, time: string | null): CalendarEventTiming {
  if (time === null) {
    return { allDay: true, endDate: addDays(date, 1), startDate: date }
  }
  const start = new Date(`${date}T${time}:00Z`)
  const end = new Date(start.getTime() + EVENT_DURATION_MINUTES * 60_000)
  return {
    allDay: false,
    end: end.toISOString().slice(0, 19),
    start: `${date}T${time}:00`,
  }
}

/**
 * Adds whole days to a YYYY-MM-DD date.
 *
 * @param date - Calendar date in YYYY-MM-DD form.
 * @param days - Days to add.
 */
function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`)
  result.setUTCDate(result.getUTCDate() + days)
  return result.toISOString().slice(0, 10)
}

/**
 * Writes the event body: products, delivery, phone, money, notes and link.
 *
 * @param order - Order with lines and payments.
 * @param appUrl - Public base URL of the panel.
 */
function buildDescription(order: OrderWithRelations, appUrl: string): string {
  const totals = calculateOrderTotals(order)
  const lines: string[] = []

  if (order.items.length > 0) {
    lines.push('Productos:')
    for (const item of order.items) lines.push(`- ${describeItem(item)}`)
  }

  const where = [order.address, order.zone ? `Zona: ${order.zone}` : null]
    .filter((part): part is string => Boolean(part))
    .join(' · ')
  lines.push(
    '',
    where
      ? `${ORDER_FULFILLMENT_LABELS[order.fulfillment]}: ${where}`
      : ORDER_FULFILLMENT_LABELS[order.fulfillment]
  )
  if (order.contactPhone) lines.push(`Teléfono: ${order.contactPhone}`)
  lines.push(
    `Total: ${formatPesos(totals.totalCents)} · Pendiente: ${formatPesos(Math.max(0, totals.pendingCents))}`
  )
  if (order.notes) lines.push('', `Notas: ${order.notes}`)
  lines.push(
    '',
    `Pedido: ${appUrl.replace(/\/$/, '')}/admin/pedidos/${order.id}`
  )
  return lines.join('\n')
}

/**
 * Describes one line with its custom-cake details when it has any.
 *
 * @param item - Order line.
 */
function describeItem(item: OrderItem): string {
  const attributes = item.attributes
  const details = attributes
    ? [
        attributes.flavor,
        attributes.filling ? `relleno ${attributes.filling}` : undefined,
        attributes.theme ? `tema ${attributes.theme}` : undefined,
        attributes.servings ? `${attributes.servings} porciones` : undefined,
        attributes.notes,
      ].filter((part): part is string => Boolean(part))
    : []
  const base = `${item.quantity}× ${item.name}`
  return details.length > 0 ? `${base} (${details.join(', ')})` : base
}

/**
 * Cuts text to a maximum length, ending with an ellipsis when shortened.
 *
 * @param text - Text to limit.
 * @param maxLength - Longest result, ellipsis included.
 */
function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1).trimEnd()}…`
}
