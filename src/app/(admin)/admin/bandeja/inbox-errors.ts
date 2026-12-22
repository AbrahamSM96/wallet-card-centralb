import { toSpanishActionError } from '@/app/(admin)/admin/action-errors'
import { InboxError, type InboxErrorCode } from '@/domain/inbox/errors'
import { describeRateLimitError } from '@/lib/inbox-format'

const INBOX_ERROR_MESSAGES: Record<InboxErrorCode, string> = {
  AI_NOT_CONFIGURED: 'La IA no está configurada.',
  AI_RATE_LIMITED:
    'La IA llegó a su límite por minuto. Intenta de nuevo en un minuto.',
  AI_REQUEST_TOO_LARGE:
    'Esta conversación es muy grande para la IA: pide más tokens de los que permite el plan. Crea el pedido a mano.',
  ANALYSIS_IN_PROGRESS:
    'Esta conversación ya se está analizando. Espera unos segundos y recarga.',
  CONVERSATION_NOT_FOUND: 'No encontramos la conversación.',
  DRAFT_NOT_FOUND: 'No encontramos el borrador.',
  DRAFT_NOT_PENDING: 'El borrador ya fue resuelto.',
  EXTRACTION_FAILED: 'No pudimos contactar a la IA. Intenta más tarde.',
  EXTRACTION_INVALID: 'La IA devolvió una respuesta inválida.',
}

/**
 * Converts inbox failures into safe Spanish UI messages.
 *
 * @param error - Unknown application failure.
 */
export function toSpanishInboxError(error: unknown): string {
  if (error instanceof InboxError) {
    if (error.code === 'AI_RATE_LIMITED') {
      return describeRateLimitError(error.retryAfterSeconds, new Date())
    }
    return INBOX_ERROR_MESSAGES[error.code]
  }
  return toSpanishActionError(error)
}
