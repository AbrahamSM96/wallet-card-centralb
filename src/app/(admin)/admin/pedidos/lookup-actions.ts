'use server'

import type { OrderCustomerOption } from '@/domain/orders/views'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { searchOrderCustomers } from '@/infrastructure/db/orders'
import { z } from 'zod'

const querySchema = z.string().trim().max(100)

/**
 * Searches customers for the order form's customer picker.
 *
 * Read-only helper: the form uses it while typing, so it returns an empty list
 * for invalid or blank input instead of an error.
 *
 * @param query - Name or phone fragment typed by the administrator.
 */
export async function searchCustomersAction(
  query: string
): Promise<OrderCustomerOption[]> {
  await requireAdmin()
  const parsed = querySchema.safeParse(query)
  if (!parsed.success || parsed.data === '') return []
  return searchOrderCustomers(parsed.data)
}
