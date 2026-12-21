'use server'

import type { OrderFormState } from '@/domain/orders/order'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { orderCalendarSync } from '@/infrastructure/order-calendar-service'
import { revalidatePath } from 'next/cache'

/**
 * Pushes every order with a missing or stale event to Google Calendar.
 *
 * @param _previousState - Previous React action state.
 */
export async function syncCalendarAction(
  _previousState: OrderFormState
): Promise<OrderFormState> {
  await requireAdmin()
  const result = await orderCalendarSync.syncAll()
  revalidatePath('/admin/calendario')

  if (result.disabled) {
    return { error: 'La sincronización con Google Calendar está apagada.' }
  }
  if (result.failed > 0) {
    return {
      error: `Se sincronizaron ${result.synced} pedidos y ${result.failed} fallaron. Revisa el último error.`,
    }
  }
  return { success: `Listo: ${result.synced} pedidos sincronizados.` }
}
