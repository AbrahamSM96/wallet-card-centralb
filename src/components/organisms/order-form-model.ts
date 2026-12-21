import { pesosToCents } from '@/domain/catalog/product'
import { calculateOrderTotals, type TotalsLine } from '@/domain/orders/order'
import type {
  OrderChannel,
  OrderFulfillment,
  OrderItem,
  OrderTotals,
} from '@/domain/orders/types'
import type { OrderDetail } from '@/domain/orders/views'

export type OrderAttributesDraft = {
  filling: string
  flavor: string
  notes: string
  servings: string
  theme: string
}

/** One line of the order form; catalog lines keep their defaults for totals. */
export type OrderDraftLine = {
  attributes: OrderAttributesDraft
  catalogCostCents: number | null
  catalogPriceCents: number | null
  cost: string
  id: string
  kind: 'catalog' | 'custom'
  name: string
  price: string
  productId: string | null
  quantity: string
}

/** Catalog product as the form needs it (cost already resolved by the page). */
export type OrderCatalogOption = {
  active: boolean
  costCents: number | null
  description: string
  emoji: string | null
  id: string
  name: string
  priceCents: number
}

/** Customer chosen in the form. `hasActiveCard` is null when unknown. */
export type OrderCustomerChoice = {
  hasActiveCard: boolean | null
  id: string
  name: string
  phone: string
}

export type OrderFormDraft = {
  address: string
  channel: OrderChannel
  contactName: string
  contactPhone: string
  customer: OrderCustomerChoice | null
  deliveryDate: string
  deliveryTime: string
  depositAmount: string
  depositMethod: '' | 'cash' | 'transfer' | 'card'
  discount: string
  fulfillment: OrderFulfillment
  lines: OrderDraftLine[]
  notes: string
  /**
   * Net amount already paid on a saved order. Read-only in the form; payments
   * are managed on the order detail. Zero for a new order.
   */
  recordedPaidCents: number
  shipping: string
  shippingCost: string
  status: 'quote' | 'confirmed' | 'delivered'
  zone: string
}

const EMPTY_ATTRIBUTES: OrderAttributesDraft = {
  filling: '',
  flavor: '',
  notes: '',
  servings: '',
  theme: '',
}

/**
 * Creates a unique key for a form line.
 */
export function newDraftLineId(): string {
  return globalThis.crypto.randomUUID()
}

/**
 * Formats integer cents as an editable decimal pesos value.
 *
 * @param cents - Amount in integer cents.
 */
export function centsToPesosInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}

/**
 * Parses a pesos input into cents, or null when blank or invalid.
 *
 * @param value - Raw input text.
 */
export function parsePesosInput(value: string): number | null {
  const trimmed = value.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) return null
  return pesosToCents(trimmed)
}

/**
 * Parses a quantity input; anything that is not a whole number counts as 0.
 *
 * @param value - Raw input text.
 */
export function parseQuantityInput(value: string): number {
  const trimmed = value.trim()
  return /^\d+$/.test(trimmed) ? Number(trimmed) : 0
}

/**
 * Creates a draft line for a catalog product, using the catalog price and cost.
 *
 * @param option - Catalog product picked by the administrator.
 */
export function createCatalogLine(option: OrderCatalogOption): OrderDraftLine {
  return {
    attributes: { ...EMPTY_ATTRIBUTES },
    catalogCostCents: option.costCents,
    catalogPriceCents: option.priceCents,
    cost: '',
    id: newDraftLineId(),
    kind: 'catalog',
    name: option.name,
    price: '',
    productId: option.id,
    quantity: '1',
  }
}

/** Creates an empty custom line (cake, breakfast, anything not in the catalog). */
export function createCustomLine(): OrderDraftLine {
  return {
    attributes: { ...EMPTY_ATTRIBUTES },
    catalogCostCents: null,
    catalogPriceCents: null,
    cost: '',
    id: newDraftLineId(),
    kind: 'custom',
    name: '',
    price: '',
    productId: null,
    quantity: '1',
  }
}

/**
 * Rebuilds a draft line from a saved order line.
 *
 * Catalog lines keep their saved name, price and cost, so editing an order
 * never silently reprices it.
 *
 * @param item - Saved order line.
 */
export function draftLineFromSaved(item: OrderItem): OrderDraftLine {
  const attributes = item.attributes ?? {}
  const isCustom = item.productId === null
  return {
    attributes: {
      filling: attributes.filling ?? '',
      flavor: attributes.flavor ?? '',
      notes: attributes.notes ?? '',
      servings:
        attributes.servings === undefined ? '' : String(attributes.servings),
      theme: attributes.theme ?? '',
    },
    catalogCostCents: isCustom ? null : item.unitCostCents,
    catalogPriceCents: isCustom ? null : item.unitPriceCents,
    cost:
      isCustom && item.unitCostCents !== null
        ? centsToPesosInput(item.unitCostCents)
        : '',
    id: newDraftLineId(),
    kind: isCustom ? 'custom' : 'catalog',
    name: item.name,
    price: centsToPesosInput(item.unitPriceCents),
    productId: item.productId,
    quantity: String(item.quantity),
  }
}

/**
 * Builds the complete draft of an existing order for the edit form.
 *
 * @param detail - Order detail loaded on the server.
 */
export function draftFromOrder(detail: OrderDetail): OrderFormDraft {
  const { order } = detail
  const customer = detail.customer
  return {
    address: order.address ?? '',
    channel: order.channel,
    contactName: order.contactName,
    contactPhone: order.contactPhone ?? '',
    customer: customer
      ? {
          hasActiveCard: customer.activeCardId !== null,
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
        }
      : null,
    deliveryDate: order.deliveryDate,
    deliveryTime: order.deliveryTime ?? '',
    depositAmount: '',
    depositMethod: '',
    discount: centsToPesosInput(order.discountCents),
    fulfillment: order.fulfillment,
    lines: order.items.map(draftLineFromSaved),
    notes: order.notes ?? '',
    recordedPaidCents: detail.totals.paidCents,
    shipping: centsToPesosInput(order.shippingChargedCents),
    shippingCost: centsToPesosInput(order.shippingCostCents),
    // Not submitted in edit mode; it only tells the form whether the order
    // already counts in the reports.
    status: order.status === 'quote' ? 'quote' : 'confirmed',
    zone: order.zone ?? '',
  }
}

/**
 * Builds the empty draft for a new order.
 *
 * @param today - Default delivery date in YYYY-MM-DD form.
 */
export function emptyOrderDraft(today: string): OrderFormDraft {
  return {
    address: '',
    channel: 'whatsapp',
    contactName: '',
    contactPhone: '',
    customer: null,
    deliveryDate: today,
    deliveryTime: '',
    depositAmount: '',
    depositMethod: '',
    discount: '',
    fulfillment: 'pickup',
    lines: [],
    notes: '',
    recordedPaidCents: 0,
    shipping: '',
    shippingCost: '',
    status: 'quote',
    zone: '',
  }
}

/**
 * Serializes draft lines into the JSON `items` field the create and update
 * actions expect.
 *
 * @param lines - Draft lines in display order.
 */
export function serializeDraftLines(lines: OrderDraftLine[]): string {
  return JSON.stringify(
    lines.map((line) =>
      line.kind === 'catalog'
        ? {
            price: line.price.trim(),
            productId: line.productId,
            quantity: line.quantity.trim(),
          }
        : {
            attributes: {
              filling: line.attributes.filling.trim(),
              flavor: line.attributes.flavor.trim(),
              notes: line.attributes.notes.trim(),
              servings: line.attributes.servings.trim(),
              theme: line.attributes.theme.trim(),
            },
            cost: line.cost.trim(),
            name: line.name.trim(),
            price: line.price.trim(),
            quantity: line.quantity.trim(),
          }
    )
  )
}

/**
 * Resolves one draft line into the price and cost used for live totals.
 *
 * @param line - Draft line.
 */
export function totalsLineOf(line: OrderDraftLine): TotalsLine {
  const typedPrice = parsePesosInput(line.price)
  if (line.kind === 'catalog') {
    return {
      quantity: parseQuantityInput(line.quantity),
      unitCostCents: line.catalogCostCents,
      unitPriceCents: typedPrice ?? line.catalogPriceCents ?? 0,
    }
  }
  return {
    quantity: parseQuantityInput(line.quantity),
    unitCostCents: parsePesosInput(line.cost),
    unitPriceCents: typedPrice ?? 0,
  }
}

/** Lines with unknown cost, split by where the cost gets fixed. */
export type MissingCostLines = {
  /** Catalog products without cost: fixed in the catalog. */
  catalog: string[]
  /** Custom lines without a typed cost: fixed right in the form. */
  custom: string[]
}

/**
 * Names the lines whose cost is unknown, so the form can warn before saving.
 *
 * Catalog lines need a resolved catalog cost; custom lines need a typed cost
 * once they have a name and a price.
 *
 * @param lines - Draft lines.
 */
export function linesWithoutCost(lines: OrderDraftLine[]): MissingCostLines {
  const missing: MissingCostLines = { catalog: [], custom: [] }
  lines.forEach((line, index) => {
    if (totalsLineOf(line).unitCostCents !== null) return
    // A custom line still being typed is not worth a warning yet.
    if (
      line.kind === 'custom' &&
      (!line.name.trim() || parsePesosInput(line.price) === null)
    ) {
      return
    }
    missing[line.kind].push(
      line.name.trim() || `Producto ${index + 1} (sin nombre)`
    )
  })
  return missing
}

/**
 * Computes the live totals panel from the draft, using the same domain rules
 * as the server. The server still validates everything on submit.
 *
 * @param draft - Current form draft.
 */
export function calculateDraftTotals(draft: OrderFormDraft): OrderTotals {
  const deposit = parsePesosInput(draft.depositAmount)
  const payments = [
    { amountCents: draft.recordedPaidCents },
    ...(deposit ? [{ amountCents: deposit }] : []),
  ]
  return calculateOrderTotals({
    discountCents: parsePesosInput(draft.discount) ?? 0,
    items: draft.lines.map(totalsLineOf),
    payments,
    shippingChargedCents: parsePesosInput(draft.shipping) ?? 0,
    shippingCostCents: parsePesosInput(draft.shippingCost) ?? 0,
  })
}
