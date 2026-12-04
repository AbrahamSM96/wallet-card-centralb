import { z } from 'zod'

import { isIsoDate } from './iso-date'
import { ORDER_CHANNELS, ORDER_STATUSES } from './types'
import type { OrderChannel, OrderStatus } from './types'

export const ORDER_STATUS_FILTERS = [
  'pending',
  ...ORDER_STATUSES,
  'all',
] as const
export type OrderStatusFilter = (typeof ORDER_STATUS_FILTERS)[number]

export type OrderListFilters = {
  channel: OrderChannel | null
  /** Inclusive lower bound, YYYY-MM-DD. */
  deliveryFrom: string | null
  /** Inclusive upper bound, YYYY-MM-DD. */
  deliveryTo: string | null
  /** Only delivered orders with an active card and no stamp yet. */
  readyToStamp: boolean
  /** Free text: order number, contact name or phone. */
  query: string
  /** `pending` means quote + confirmed. */
  status: OrderStatusFilter
}

export const DEFAULT_ORDER_LIST_FILTERS: OrderListFilters = {
  channel: null,
  deliveryFrom: null,
  deliveryTo: null,
  query: '',
  readyToStamp: false,
  status: 'pending',
}

const dateParam = z.string().refine(isIsoDate)

/**
 * Expands an order status filter into concrete statuses (null = no filter).
 *
 * @param status - Status filter chosen in the panel.
 */
export function statusesForFilter(
  status: OrderStatusFilter
): OrderStatus[] | null {
  if (status === 'all') return null
  if (status === 'pending') return ['quote', 'confirmed']
  return [status]
}

/**
 * Parses URL search params into list filters, falling back to defaults.
 *
 * Params: `estado`, `canal`, `desde`, `hasta`, `q`, `sellar=1`.
 *
 * @param params - Next.js `searchParams` record.
 */
export function parseOrderListFilters(
  params: Record<string, string | string[] | undefined>
): OrderListFilters {
  /**
   *
   */
  const status = z
    .enum(ORDER_STATUS_FILTERS)
    .safeParse(firstParam(params, 'estado'))
  const channel = z.enum(ORDER_CHANNELS).safeParse(firstParam(params, 'canal'))
  const from = dateParam.safeParse(firstParam(params, 'desde'))
  const to = dateParam.safeParse(firstParam(params, 'hasta'))

  return {
    channel: channel.success ? channel.data : null,
    deliveryFrom: from.success ? from.data : null,
    deliveryTo: to.success ? to.data : null,
    query: (firstParam(params, 'q') ?? '').trim().slice(0, 100),
    readyToStamp: firstParam(params, 'sellar') === '1',
    status: status.success ? status.data : DEFAULT_ORDER_LIST_FILTERS.status,
  }
}

/**
 * Reads the first value of a search param.
 *
 * @param params - Next.js `searchParams` record.
 * @param key - Param name.
 */
function firstParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const value = params[key]
  return Array.isArray(value) ? value[0] : value
}
