'use server'

import { normalizePublicCode } from '@/domain/loyalty/public-code'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { findCardByPublicCode } from '@/infrastructure/db/admin-dashboard'
import { z } from 'zod'

const publicCodeInputSchema = z.string().trim().min(1).max(100)

export type CardCodeLookupResult =
  | { customerId: string; status: 'found' }
  | { customerId: string; message: string; status: 'voided' }
  | { message: string; status: 'invalid' | 'not_found' }

/**
 * Authenticates an administrator and resolves one scanned public card code.
 *
 * @param code - Untrusted QR payload or manual card code.
 */
export async function findCardByPublicCodeAction(
  code: string
): Promise<CardCodeLookupResult> {
  await requireAdmin()
  const parsed = publicCodeInputSchema.safeParse(code)
  const publicCode = parsed.success ? normalizePublicCode(parsed.data) : null
  if (!publicCode) {
    return { message: 'Código no reconocido.', status: 'invalid' }
  }

  const card = await findCardByPublicCode(publicCode)
  if (!card) {
    return { message: 'No encontramos esa tarjeta.', status: 'not_found' }
  }
  if (card.status === 'voided') {
    return {
      customerId: card.customerId,
      message: 'Esta tarjeta fue anulada.',
      status: 'voided',
    }
  }
  return { customerId: card.customerId, status: 'found' }
}
