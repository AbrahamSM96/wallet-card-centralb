import type { ExtractedItem } from '@/domain/inbox/types'
import type { DraftDetail } from '@/domain/inbox/views'
import type { OrderItemAttributes } from '@/domain/orders/types'

import {
  centsToPesosInput,
  createCatalogLine,
  createCustomLine,
  emptyOrderDraft,
  type OrderCatalogOption,
  type OrderDraftLine,
  type OrderFormDraft,
} from './order-form-model'

/** Field limits the order form enforces; longer model text is cut to fit. */
const CONTACT_NAME_MAX = 120
const ADDRESS_MAX = 300
const NOTES_MAX = 2000

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const DELIVERY_TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export type DraftPrefillInput = {
  catalog: OrderCatalogOption[]
  draft: DraftDetail
  today: string
}

/**
 * Turns a pending inbox draft into the starting values of the order form.
 *
 * Rules:
 * - Catalog products (active, found by `productId`) use the current catalog
 *   name and price; the model's price is ignored. Their attributes go to the
 *   notes because catalog lines do not store attributes.
 * - Anything else becomes a custom line with the model's name and price.
 * - Totals are never taken from the model; the form recalculates them.
 * - A linked customer is used as is, so name and phone come from the customer.
 *
 * Returns null when the stored extraction is unreadable.
 *
 * @param input - Draft, catalog with current data, and Mexico City today.
 */
export function buildDraftPrefill(
  input: DraftPrefillInput
): OrderFormDraft | null {
  const { catalog, draft, today } = input
  const extraction = draft.extraction
  if (!extraction) return null

  const { conversation } = draft
  const customer =
    conversation.customerId && conversation.customerName
      ? {
          hasActiveCard: null,
          id: conversation.customerId,
          name: conversation.customerName,
          phone: conversation.contactPhone ?? '',
        }
      : null

  const catalogById = new Map(catalog.map((option) => [option.id, option]))
  const attributeNotes: string[] = []
  const lines = extraction.items.map((item) => {
    const option = item.productId ? catalogById.get(item.productId) : undefined
    if (option?.active) {
      const line = createCatalogLine(option)
      line.quantity = String(item.quantity)
      const details = describeAttributes(item.attributes)
      if (details) attributeNotes.push(`${option.name}: ${details}`)
      return line
    }
    return customLineFrom(item)
  })

  const notes = [
    extraction.notes?.trim() ?? '',
    attributeNotes.length > 0
      ? `Detalles de la bandeja:\n${attributeNotes.map((note) => `- ${note}`).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, NOTES_MAX)

  const deposit = extraction.depositPesos
  const base = emptyOrderDraft(validIsoDate(extraction.deliveryDate) ?? today)

  return {
    ...base,
    address: (extraction.address ?? '').slice(0, ADDRESS_MAX),
    channel: conversation.channel,
    contactName: customer
      ? ''
      : (extraction.contactName ?? conversation.contactName ?? '').slice(
          0,
          CONTACT_NAME_MAX
        ),
    contactPhone: customer ? '' : (conversation.contactPhone ?? ''),
    customer,
    deliveryTime:
      extraction.deliveryTime && DELIVERY_TIME.test(extraction.deliveryTime)
        ? extraction.deliveryTime
        : '',
    depositAmount:
      deposit && deposit > 0
        ? centsToPesosInput(Math.round(deposit * 100))
        : '',
    depositMethod:
      deposit && deposit > 0 ? (extraction.depositMethod ?? '') : '',
    fulfillment:
      extraction.fulfillment ??
      (extraction.shippingPesos && extraction.shippingPesos > 0
        ? 'delivery'
        : 'pickup'),
    lines,
    notes,
    shipping:
      extraction.shippingPesos && extraction.shippingPesos > 0
        ? centsToPesosInput(Math.round(extraction.shippingPesos * 100))
        : base.shipping,
    status: 'quote',
  }
}

/**
 * Builds a custom line from a detected item that is not a usable catalog product.
 *
 * @param item - Detected item from the model.
 */
function customLineFrom(item: ExtractedItem): OrderDraftLine {
  const line = createCustomLine()
  const attributes = item.attributes
  return {
    ...line,
    attributes: {
      filling: attributes?.filling ?? '',
      flavor: attributes?.flavor ?? '',
      notes: attributes?.notes ?? '',
      servings:
        attributes?.servings === undefined ? '' : String(attributes.servings),
      theme: attributes?.theme ?? '',
    },
    name: item.name,
    price:
      item.unitPricePesos === null
        ? ''
        : centsToPesosInput(Math.round(item.unitPricePesos * 100)),
    quantity: String(item.quantity),
  }
}

/**
 * Describes the attributes of a line in one readable sentence, or null.
 *
 * @param attributes - Attributes detected by the model.
 */
function describeAttributes(
  attributes: OrderItemAttributes | null
): string | null {
  if (!attributes) return null
  const parts: string[] = []
  if (attributes.flavor) parts.push(`sabor ${attributes.flavor}`)
  if (attributes.filling) parts.push(`relleno ${attributes.filling}`)
  if (attributes.theme) parts.push(`tema ${attributes.theme}`)
  if (attributes.servings !== undefined) {
    parts.push(`${attributes.servings} porciones`)
  }
  if (attributes.notes) parts.push(attributes.notes)
  return parts.length > 0 ? parts.join(', ') : null
}

/**
 * Keeps a model date only when it is a real YYYY-MM-DD calendar date.
 *
 * @param value - Date text from the model, or null.
 */
function validIsoDate(value: string | null): string | null {
  if (!value || !ISO_DATE.test(value)) return null
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
    ? null
    : value
}
