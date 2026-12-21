import {
  MAX_PRODUCT_AMOUNT_PESOS,
  pesosToCents,
} from '@/domain/catalog/product'
import { z } from 'zod'

import { isIsoDate } from './iso-date'
import {
  INITIAL_ORDER_STATUSES,
  type InitialOrderStatus,
  ORDER_CHANNELS,
  ORDER_FULFILLMENTS,
  ORDER_STATUSES,
  type OrderChannel,
  type OrderFulfillment,
  type OrderItemAttributes,
  type OrderStampStatus,
  type OrderStatus,
  type OrderTotals,
  PAYMENT_KINDS,
  PAYMENT_METHODS,
  type PaymentKind,
  type PaymentMethod,
} from './types'

export const MAX_ORDER_AMOUNT_CENTS = MAX_PRODUCT_AMOUNT_PESOS * 100
export const MAX_ORDER_ITEMS = 100
export const MAX_ITEM_QUANTITY = 10_000

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  cancelled: [],
  confirmed: ['delivered', 'cancelled'],
  delivered: [],
  quote: ['confirmed', 'cancelled'],
}

/** Line of an order as written by the form, before the catalog snapshot. */
export type OrderItemInput = {
  attributes: OrderItemAttributes | null
  /** Only for custom lines (no productId); catalog lines use the catalog name. */
  name: string | null
  productId: string | null
  quantity: number
  /** Null on catalog lines means "use the catalog price". */
  unitPriceCents: number | null
  /** Only for custom lines; catalog cost is always resolved by the service. */
  unitCostCents: number | null
}

export type PaymentInput = {
  amountCents: number
  kind: PaymentKind
  method: PaymentMethod
  /** Null means "now". */
  paidAt: Date | null
}

/** Fields shared by creating and editing an order. */
export type OrderWriteInput = {
  address: string | null
  channel: OrderChannel
  contactName: string | null
  contactPhone: string | null
  customerId: string | null
  deliveryDate: string
  deliveryTime: string | null
  discountCents: number
  fulfillment: OrderFulfillment
  items: OrderItemInput[]
  notes: string | null
  shippingChargedCents: number
  shippingCostCents: number
  zone: string | null
}

export type CreateOrderInput = OrderWriteInput & {
  initialPayment: PaymentInput | null
  sourceText: string | null
  status: InitialOrderStatus
}

export type OrderFormState = {
  error?: string
  success?: string
}

export type TotalsLine = {
  quantity: number
  unitCostCents: number | null
  unitPriceCents: number
}

export type TotalsInput = {
  discountCents: number
  items: TotalsLine[]
  payments: Array<{ amountCents: number }>
  shippingChargedCents: number
  shippingCostCents: number
}

const PESOS_MESSAGE = 'Usa un monto válido con hasta dos decimales.'
const MAX_AMOUNT_MESSAGE = `El monto no puede superar $${MAX_PRODUCT_AMOUNT_PESOS.toLocaleString('en-US')}.`

const pesosSchema = z.preprocess(
  (value) => (typeof value === 'number' ? String(value) : value),
  z
    .string(PESOS_MESSAGE)
    .trim()
    .regex(/^\d+(?:\.\d{1,2})?$/, PESOS_MESSAGE)
    .transform(pesosToCents)
    .refine((cents) => cents <= MAX_ORDER_AMOUNT_CENTS, MAX_AMOUNT_MESSAGE)
)

const optionalPesosSchema = z.preprocess(
  (value) => (value === null || value === undefined ? '' : value),
  z
    .union([z.literal(''), pesosSchema])
    .transform((value) => (value === '' ? null : value))
)

const DELIVERY_TIME_MESSAGE = 'La hora de entrega no es válida.'

/** Optional 24-hour 'HH:MM' delivery time where blank means null. */
export const deliveryTimeSchema = z.preprocess(
  (value) => (value === null || value === undefined ? '' : value),
  z
    .string()
    .trim()
    .refine(
      (value) => value === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
      DELIVERY_TIME_MESSAGE
    )
    .transform((value) => (value === '' ? null : value))
) as z.ZodType<string | null>

/**
 * Builds a trimmed optional text field where blank means null.
 *
 * @param max - Maximum length after trimming.
 */
function optionalText(max: number): z.ZodType<string | null> {
  return z.preprocess(
    (value) => (value === null || value === undefined ? '' : value),
    z
      .string()
      .trim()
      .max(max, `Máximo ${max} caracteres.`)
      .transform((value) => (value === '' ? null : value))
  ) as z.ZodType<string | null>
}

const itemAttributeText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((value) => (value ? value : undefined))

const itemAttributesSchema = z
  .object({
    filling: itemAttributeText,
    flavor: itemAttributeText,
    notes: itemAttributeText,
    servings: z
      .preprocess(
        (value) => (value === '' || value === null ? undefined : value),
        z.coerce.number().int().min(1).max(10_000).optional()
      )
      .optional(),
    theme: itemAttributeText,
  })
  .transform((attributes): OrderItemAttributes | null => {
    const cleaned = Object.fromEntries(
      Object.entries(attributes).filter(([, value]) => value !== undefined)
    ) as OrderItemAttributes
    return Object.keys(cleaned).length > 0 ? cleaned : null
  })

export const orderItemFormSchema = z
  .object({
    attributes: itemAttributesSchema
      .nullish()
      .transform((value) => value ?? null),
    cost: optionalPesosSchema,
    name: optionalText(160),
    price: optionalPesosSchema,
    productId: optionalText(80),
    quantity: z.coerce
      .number('La cantidad no es válida.')
      .int('La cantidad debe ser un número entero.')
      .min(1, 'La cantidad debe ser al menos 1.')
      .max(MAX_ITEM_QUANTITY, 'La cantidad es demasiado grande.'),
  })
  .superRefine((item, context) => {
    if (item.productId) return
    if (!item.name) {
      context.addIssue({
        code: 'custom',
        message: 'El producto personalizado necesita un nombre.',
        path: ['name'],
      })
    }
    if (item.price === null) {
      context.addIssue({
        code: 'custom',
        message: 'El producto personalizado necesita un precio.',
        path: ['price'],
      })
    }
  })
  .transform((item): OrderItemInput =>
    item.productId
      ? {
          attributes: null,
          name: null,
          productId: item.productId,
          quantity: item.quantity,
          unitCostCents: null,
          unitPriceCents: item.price,
        }
      : {
          attributes: item.attributes,
          name: item.name,
          productId: null,
          quantity: item.quantity,
          unitCostCents: item.cost,
          unitPriceCents: item.price,
        }
  )

const itemsJsonSchema = z
  .string('Agrega al menos un producto.')
  .transform((value, context): unknown => {
    try {
      return JSON.parse(value) as unknown
    } catch {
      context.addIssue({
        code: 'custom',
        message: 'No pudimos leer los productos del pedido.',
      })
      return z.NEVER
    }
  })
  .pipe(
    z
      .array(orderItemFormSchema, 'Agrega al menos un producto.')
      .min(1, 'Agrega al menos un producto.')
      .max(MAX_ORDER_ITEMS, 'Demasiados productos en el pedido.')
  )

const dateSchema = z
  .string('Elige la fecha de entrega.')
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Elige la fecha de entrega.')
  .refine(isIsoDate, 'La fecha de entrega no es válida.')

const orderBaseShape = {
  address: optionalText(300),
  channel: z.enum(ORDER_CHANNELS, 'Elige el canal del pedido.'),
  contactName: optionalText(120),
  contactPhone: optionalText(40),
  customerId: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.uuid('El cliente no es válido.').optional()
  ),
  deliveryDate: dateSchema,
  deliveryTime: deliveryTimeSchema,
  discount: optionalPesosSchema,
  fulfillment: z.enum(ORDER_FULFILLMENTS, 'Elige el tipo de entrega.'),
  items: itemsJsonSchema,
  notes: optionalText(2000),
  shipping: optionalPesosSchema,
  shippingCost: optionalPesosSchema,
  zone: optionalText(100),
}

type OrderBaseParsed = {
  address: string | null
  channel: OrderChannel
  contactName: string | null
  contactPhone: string | null
  customerId?: string | undefined
  deliveryDate: string
  deliveryTime: string | null
  discount: number | null
  fulfillment: OrderFulfillment
  items: OrderItemInput[]
  notes: string | null
  shipping: number | null
  shippingCost: number | null
  zone: string | null
}

/**
 * Validates cross-field rules shared by create and update forms.
 *
 * @param order - Parsed base fields.
 * @param context - Zod refinement context.
 */
function refineOrderBase(
  order: OrderBaseParsed,
  context: z.RefinementCtx
): void {
  if (!order.customerId && !order.contactName) {
    context.addIssue({
      code: 'custom',
      message: 'Elige un cliente o escribe el nombre de contacto.',
      path: ['contactName'],
    })
  }
  if (order.fulfillment === 'delivery' && !order.address) {
    context.addIssue({
      code: 'custom',
      message: 'La entrega a domicilio necesita una dirección.',
      path: ['address'],
    })
  }
}

/**
 * Maps parsed base fields to the domain write input.
 *
 * @param order - Parsed base fields.
 */
function toOrderWriteInput(order: OrderBaseParsed): OrderWriteInput {
  const isDelivery = order.fulfillment === 'delivery'
  return {
    address: isDelivery ? order.address : null,
    channel: order.channel,
    contactName: order.contactName,
    contactPhone: order.contactPhone,
    customerId: order.customerId ?? null,
    deliveryDate: order.deliveryDate,
    deliveryTime: order.deliveryTime,
    discountCents: order.discount ?? 0,
    fulfillment: order.fulfillment,
    items: order.items,
    notes: order.notes,
    shippingChargedCents: order.shipping ?? 0,
    shippingCostCents: order.shippingCost ?? 0,
    zone: isDelivery ? order.zone : null,
  }
}

export const updateOrderFormSchema = z
  .object(orderBaseShape)
  .superRefine(refineOrderBase)
  .transform((order): OrderWriteInput => toOrderWriteInput(order))

export const createOrderFormSchema = z
  .object({
    ...orderBaseShape,
    depositAmount: optionalPesosSchema,
    depositMethod: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      z.enum(PAYMENT_METHODS).optional()
    ),
    sourceText: optionalText(20_000),
    status: z.enum(INITIAL_ORDER_STATUSES, 'Elige el estado inicial.'),
  })
  .superRefine((order, context) => {
    refineOrderBase(order, context)
    if (order.depositAmount !== null && order.depositAmount <= 0) {
      context.addIssue({
        code: 'custom',
        message: 'El anticipo debe ser mayor a cero.',
        path: ['depositAmount'],
      })
    }
    if (order.depositAmount && !order.depositMethod) {
      context.addIssue({
        code: 'custom',
        message: 'Elige el método del anticipo.',
        path: ['depositMethod'],
      })
    }
  })
  .transform((order): CreateOrderInput => ({
    ...toOrderWriteInput(order as OrderBaseParsed),
    initialPayment:
      order.depositAmount && order.depositMethod
        ? {
            amountCents: order.depositAmount,
            kind: 'deposit',
            method: order.depositMethod,
            paidAt: null,
          }
        : null,
    sourceText: order.sourceText,
    status: order.status,
  }))

export const paymentFormSchema = z
  .object({
    amount: pesosSchema,
    kind: z.enum(PAYMENT_KINDS, 'Elige el tipo de pago.'),
    method: z.enum(PAYMENT_METHODS, 'Elige el método de pago.'),
    paidDate: z.preprocess(
      (value) => (value === '' || value === null ? undefined : value),
      dateSchema.optional()
    ),
  })
  .refine((payment) => payment.amount > 0, {
    message: 'El pago debe ser mayor a cero.',
    path: ['amount'],
  })
  .transform((payment): PaymentInput => ({
    amountCents: payment.amount,
    kind: payment.kind,
    method: payment.method,
    // Noon UTC keeps the calendar day stable across Mexican time zones.
    paidAt: payment.paidDate ? new Date(`${payment.paidDate}T12:00:00Z`) : null,
  }))

export const orderStatusSchema = z.enum(ORDER_STATUSES)

export const orderNotesSchema = optionalText(2000)

/** Unit cost typed in pesos; blank means null (no cost). */
export const orderItemCostSchema = optionalPesosSchema

/**
 * Computes subtotal, total, cost, profit and balance of an order.
 *
 * Profit and cost are null when any line has no cost, never a made-up number.
 *
 * @param input - Lines, shipping, discount and payments in cents.
 */
export function calculateOrderTotals(input: TotalsInput): OrderTotals {
  const subtotalCents = input.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPriceCents,
    0
  )
  const totalCents = Math.max(
    0,
    subtotalCents + input.shippingChargedCents - input.discountCents
  )
  const hasMissingCost = input.items.some((item) => item.unitCostCents === null)
  const costCents = hasMissingCost
    ? null
    : input.items.reduce(
        (sum, item) => sum + item.quantity * (item.unitCostCents ?? 0),
        input.shippingCostCents
      )
  const paidCents = input.payments.reduce(
    (sum, payment) => sum + payment.amountCents,
    0
  )

  return {
    costCents,
    discountCents: input.discountCents,
    paidCents,
    pendingCents: totalCents - paidCents,
    profitCents: costCents === null ? null : totalCents - costCents,
    shippingChargedCents: input.shippingChargedCents,
    subtotalCents,
    totalCents,
  }
}

/**
 * Reports whether a discount is larger than the order subtotal.
 *
 * @param discountCents - Discount in cents.
 * @param subtotalCents - Sum of the lines in cents.
 */
export function discountExceedsSubtotal(
  discountCents: number,
  subtotalCents: number
): boolean {
  return discountCents > subtotalCents
}

/**
 * Lists the statuses reachable from the given one.
 *
 * @param status - Current status.
 */
export function nextStatuses(status: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[status]
}

/**
 * Reports whether a status change is allowed.
 *
 * @param from - Current status.
 * @param to - Requested status.
 */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to)
}

/**
 * Reports whether lines, shipping, discount and delivery can still change.
 *
 * @param status - Current status.
 */
export function isEditable(status: OrderStatus): boolean {
  return status === 'quote' || status === 'confirmed'
}

/**
 * Reports whether an order accepts new payments.
 *
 * @param status - Current status.
 */
export function acceptsPayments(status: OrderStatus): boolean {
  return status !== 'cancelled'
}

/**
 * Formats a sequence value as the human-readable order number.
 *
 * @param sequenceValue - Positive integer from `order_number_seq`.
 */
export function formatOrderNumber(sequenceValue: number): string {
  return `P-${String(sequenceValue).padStart(6, '0')}`
}

/**
 * Summarises the loyalty stamp state for the detail page.
 *
 * @param status - Order status.
 * @param stampedAt - When the stamp was recorded, if ever.
 * @param hasActiveCard - Whether the linked customer has a non-voided card.
 */
export function orderStampStatus(
  status: OrderStatus,
  stampedAt: Date | null,
  hasActiveCard: boolean
): OrderStampStatus {
  if (stampedAt) return 'stamped'
  if (status !== 'delivered') return 'not_delivered'
  return hasActiveCard ? 'ready' : 'no_card'
}

/**
 * Reports whether a delivered order is waiting for its manual stamp.
 *
 * @param status - Order status.
 * @param stampedAt - When the stamp was recorded, if ever.
 * @param hasActiveCard - Whether the linked customer has a non-voided card.
 */
export function isReadyToStamp(
  status: OrderStatus,
  stampedAt: Date | null,
  hasActiveCard: boolean
): boolean {
  return orderStampStatus(status, stampedAt, hasActiveCard) === 'ready'
}
