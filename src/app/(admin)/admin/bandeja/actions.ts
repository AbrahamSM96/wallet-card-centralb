'use server'

import type { AnalysisOutcome } from '@/domain/inbox/inbox-service'
import { isSyncInFlight, syncRequestState } from '@/domain/inbox/sync-request'
import type { InboxFormState } from '@/domain/inbox/views'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getIntegrationStatus } from '@/infrastructure/db/inbox'
import {
  cancelWhatsAppSyncRequest,
  requestWhatsAppSync,
} from '@/infrastructure/db/whatsapp-sync-requests'
import { inboxService, isAiConfigured } from '@/infrastructure/inbox-service'
import { triggerMacSync } from '@/infrastructure/inbox/mac-sync-trigger'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { toSpanishInboxError } from './inbox-errors'

const idSchema = z.uuid()

const ANALYSIS_MESSAGES: Record<AnalysisOutcome, string> = {
  created: 'Listo el análisis: se creó un borrador de pedido.',
  no_order: 'Listo el análisis: no se detectó ningún pedido en este chat.',
  updated: 'Listo el análisis: se actualizó el borrador de pedido.',
}

/**
 * Analyzes a conversation right away and reports what happened, so the
 * button can show a pending state and a final result.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `conversationId`.
 */
export async function requestAnalysisAction(
  _previousState: InboxFormState,
  formData: FormData
): Promise<InboxFormState> {
  await requireAdmin()
  const conversationId = idSchema.safeParse(formData.get('conversationId'))
  if (!conversationId.success) return { error: 'La conversación no es válida.' }
  if (!isAiConfigured) return { error: 'La IA no está configurada.' }

  let outcome: AnalysisOutcome
  try {
    outcome = await inboxService.analyzeNow(conversationId.data)
  } catch (error) {
    revalidatePath(`/admin/bandeja/conversaciones/${conversationId.data}`)
    return { error: toSpanishInboxError(error) }
  }
  revalidatePath('/admin/bandeja')
  revalidatePath(`/admin/bandeja/conversaciones/${conversationId.data}`)
  return { success: ANALYSIS_MESSAGES[outcome] }
}

/**
 * Dismisses a pending draft.
 *
 * @param _previousState - Previous React action state.
 * @param formData - `draftId`.
 */
export async function dismissDraftAction(
  _previousState: InboxFormState,
  formData: FormData
): Promise<InboxFormState> {
  const admin = await requireAdmin()
  const draftId = idSchema.safeParse(formData.get('draftId'))
  if (!draftId.success) return { error: 'El borrador no es válido.' }

  try {
    await inboxService.dismissDraft(draftId.data, admin.id)
  } catch (error) {
    return { error: toSpanishInboxError(error) }
  }
  revalidatePath('/admin/bandeja')
  return { success: 'Borrador descartado.' }
}

/**
 * Asks the Mac to sync WhatsApp right now. The request is stored first so
 * the Mac's run can claim it; if the Mac does not answer, it is dropped.
 *
 * @param _previousState - Previous React action state.
 */
export async function requestWhatsAppSyncAction(
  _previousState: InboxFormState
): Promise<InboxFormState> {
  await requireAdmin()
  const now = new Date()
  const { whatsappSync } = await getIntegrationStatus()
  if (isSyncInFlight(syncRequestState(whatsappSync, now))) {
    return { error: 'Ya hay una sincronización en curso.' }
  }
  await requestWhatsAppSync(now)
  const trigger = await triggerMacSync()
  if (trigger === 'unavailable') {
    await cancelWhatsAppSyncRequest()
    return {
      error:
        'La Mac no respondió. Revisa que esté encendida, despierta y con wa:serve corriendo.',
    }
  }
  if (trigger === 'busy') {
    await cancelWhatsAppSyncRequest()
    return { error: 'La Mac ya está sincronizando. Espera a que termine.' }
  }
  revalidatePath('/admin/bandeja')
  // The refreshed status shows the progress, so no success message here.
  return {}
}
