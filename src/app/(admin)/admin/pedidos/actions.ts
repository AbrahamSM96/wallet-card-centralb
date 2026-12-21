'use server'

import {
  createOrderFormSchema,
  type OrderFormState,
  orderItemCostSchema,
  orderNotesSchema,
  orderStatusSchema,
  paymentFormSchema,
  updateOrderFormSchema,
} from '@/domain/orders/order'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { inboxService } from '@/infrastructure/inbox-service'
import { scheduleOrderCalendarSync } from '@/infrastructure/order-calendar-service'
import { orderService } from '@/infrastructure/order-service'
import { ServerLogger } from '@/infrastructure/server-logger'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { toSpanishOrderError } from './order-errors'

const idSchema = z.uuid()

/**
 * Creates an order and redirects to its detail page.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted order form input.
 */
export async function createOrderAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const admin = await requireAdmin()
  const parsed = createOrderFormSchema.safeParse({
    ...readOrderFields(formData),
    depositAmount: text(formData, 'depositAmount'),
    depositMethod: text(formData, 'depositMethod'),
    sourceText: text(formData, 'sourceText'),
    status: text(formData, 'status'),
  })
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  let result: Awaited<ReturnType<typeof orderService.createOrder>>
  try {
    result = await orderService.createOrder(parsed.data, admin.id)
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }

  await acceptDraftIfPresent(formData, result.id, admin.id)
  scheduleOrderCalendarSync(result.id)
  revalidateOrderPaths(result.id, result.customerId)
  redirect(`/admin/pedidos/${result.id}`)
}

/**
 * Updates an open order and redirects to its detail page.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted order form input plus `orderId`.
 */
export async function updateOrderAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  if (!orderId.success) return { error: 'El pedido no es válido.' }
  const parsed = updateOrderFormSchema.safeParse(readOrderFields(formData))
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  let result: Awaited<ReturnType<typeof orderService.updateOrder>>
  try {
    result = await orderService.updateOrder(orderId.data, parsed.data)
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }

  scheduleOrderCalendarSync(result.id)
  revalidateOrderPaths(result.id, result.customerId)
  redirect(`/admin/pedidos/${result.id}`)
}

/**
 * Moves an order to another status.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId` and target `status`.
 */
export async function changeOrderStatusAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  const status = orderStatusSchema.safeParse(formData.get('status'))
  if (!orderId.success || !status.success) {
    return { error: 'El cambio de estado no es válido.' }
  }

  try {
    const result = await orderService.changeStatus(orderId.data, status.data)
    scheduleOrderCalendarSync(orderId.data)
    revalidateOrderPaths(orderId.data, result.customerId)
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
  return { success: 'Estado actualizado.' }
}

/**
 * Records a payment on an order.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId`, `amount`, `method`, `kind`, optional `paidDate`.
 */
export async function addPaymentAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const admin = await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  if (!orderId.success) return { error: 'El pedido no es válido.' }
  const parsed = paymentFormSchema.safeParse({
    amount: text(formData, 'amount'),
    kind: text(formData, 'kind'),
    method: text(formData, 'method'),
    paidDate: text(formData, 'paidDate'),
  })
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  try {
    await orderService.addPayment(orderId.data, parsed.data, admin.id)
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
  // The event description shows the pending balance.
  scheduleOrderCalendarSync(orderId.data)
  revalidateOrderPaths(orderId.data, null)
  return { success: 'Pago registrado.' }
}

/**
 * Deletes a mistaken payment.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId` and `paymentId`.
 */
export async function deletePaymentAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  const paymentId = idSchema.safeParse(formData.get('paymentId'))
  if (!orderId.success || !paymentId.success) {
    return { error: 'El pago no es válido.' }
  }

  try {
    await orderService.deletePayment(orderId.data, paymentId.data)
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
  scheduleOrderCalendarSync(orderId.data)
  revalidateOrderPaths(orderId.data, null)
  return { success: 'Pago eliminado.' }
}

/**
 * Edits the notes of an order in any status.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId` and `notes`.
 */
export async function updateOrderNotesAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  const notes = orderNotesSchema.safeParse(text(formData, 'notes'))
  if (!orderId.success) return { error: 'El pedido no es válido.' }
  if (!notes.success) return { error: firstIssue(notes.error) }

  try {
    await orderService.updateNotes(orderId.data, notes.data)
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
  scheduleOrderCalendarSync(orderId.data)
  revalidateOrderPaths(orderId.data, null)
  return { success: 'Notas guardadas.' }
}

/**
 * Corrects the saved unit cost of one order line.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId`, `itemId` and `cost` in pesos (blank clears it).
 */
export async function updateOrderItemCostAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const admin = await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  const itemId = idSchema.safeParse(formData.get('itemId'))
  if (!orderId.success || !itemId.success) {
    return { error: 'El producto no es válido.' }
  }
  const cost = orderItemCostSchema.safeParse(text(formData, 'cost'))
  if (!cost.success) return { error: firstIssue(cost.error) }

  try {
    await orderService.updateItemCost({
      adminId: admin.id,
      itemId: itemId.data,
      orderId: orderId.data,
      unitCostCents: cost.data,
    })
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
  revalidateOrderPaths(orderId.data, null)
  return { success: 'Costo guardado.' }
}

/**
 * Stamps the customer's loyalty card for a delivered order (manual).
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId`.
 */
export async function stampOrderAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  const admin = await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  if (!orderId.success) return { error: 'El pedido no es válido.' }

  try {
    const result = await orderService.stampOrder(orderId.data, admin.id)
    revalidateOrderPaths(orderId.data, result.customerId)
    revalidatePath('/admin/clientes')
    revalidatePath('/admin')
    return { success: `Sello agregado por el pedido ${result.orderNumber}.` }
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
}

/**
 * Links a confirmed or delivered order without customer to one by phone,
 * creating a draft customer when nobody owns that phone yet.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `orderId`.
 */
export async function linkOrderCustomerAction(
  _previousState: OrderFormState,
  formData: FormData
): Promise<OrderFormState> {
  await requireAdmin()
  const orderId = idSchema.safeParse(formData.get('orderId'))
  if (!orderId.success) return { error: 'El pedido no es válido.' }

  try {
    const customer = await orderService.linkCustomer(orderId.data)
    if (!customer) {
      return {
        error:
          'No se pudo crear el cliente. Revisa que el pedido esté confirmado o entregado y tenga un celular de 10 dígitos.',
      }
    }
    revalidateOrderPaths(orderId.data, customer.id)
    return { success: `Pedido ligado a ${customer.name}.` }
  } catch (error) {
    return { error: toSpanishOrderError(error) }
  }
}

/**
 * Marks the inbox draft behind a new order as accepted (hidden `draftId`).
 *
 * The order already exists, so a draft that can no longer be accepted is
 * logged instead of failing the request.
 *
 * @param formData - Submitted form.
 * @param orderId - Order just created.
 * @param adminId - Administrator who created it.
 */
async function acceptDraftIfPresent(
  formData: FormData,
  orderId: string,
  adminId: string
): Promise<void> {
  const draftId = idSchema.safeParse(formData.get('draftId'))
  if (!draftId.success) return
  try {
    await inboxService.acceptDraft(draftId.data, orderId, adminId)
    revalidatePath('/admin/bandeja')
  } catch (error) {
    new ServerLogger().error('Inbox draft could not be accepted', error)
  }
}

/**
 * Reads a FormData entry as a string ('' when absent).
 *
 * @param formData - Submitted form.
 * @param name - Field name.
 */
function text(formData: FormData, name: string): string {
  const value = formData.get(name)
  return typeof value === 'string' ? value : ''
}

/**
 * Reads the fields shared by the create and edit forms.
 *
 * @param formData - Submitted form.
 */
function readOrderFields(formData: FormData): Record<string, string> {
  const names = [
    'address',
    'channel',
    'contactName',
    'contactPhone',
    'customerId',
    'deliveryDate',
    'deliveryTime',
    'discount',
    'fulfillment',
    'items',
    'notes',
    'shipping',
    'shippingCost',
    'zone',
  ]
  return Object.fromEntries(names.map((name) => [name, text(formData, name)]))
}

/**
 * Picks the first validation message to show in the form.
 *
 * @param error - Zod error.
 */
function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Revisa los datos del pedido.'
}

/**
 * Revalidates panel views touched by an order mutation.
 *
 * @param orderId - Order whose detail changed.
 * @param customerId - Linked customer, if any.
 */
function revalidateOrderPaths(
  orderId: string,
  customerId: string | null
): void {
  revalidatePath('/admin/pedidos')
  revalidatePath(`/admin/pedidos/${orderId}`)
  if (!customerId) return
  // The order may have just created a draft customer.
  revalidatePath('/admin/clientes')
  revalidatePath(`/admin/clientes/${customerId}`)
}
