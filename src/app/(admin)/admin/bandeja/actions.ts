'use server'

import type { AnalysisOutcome } from '@/domain/inbox/inbox-service'
import type { InboxFormState } from '@/domain/inbox/views'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getAiQuotaStatus } from '@/infrastructure/db/inbox'
import { inboxService, isAiConfigured } from '@/infrastructure/inbox-service'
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
    revalidatePath('/admin/bandeja')
    return { error: toSpanishInboxError(error) }
  }
  revalidatePath('/admin/bandeja')
  return { success: ANALYSIS_MESSAGES[outcome] }
}

export type AnalysisDrainState =
  | { error: string }
  | {
      analyzed: number
      drafted: number
      failed: number
      /** ISO time the provider allows requests again, when rate limited. */
      retryAt: string | null
      /** Conversations still queued after this run. */
      remaining: number
    }

/**
 * Flags every conversation with unseen messages for analysis (the
 * "Analizar pendientes" button) and returns the size of the queue.
 */
export async function queuePendingAnalysisAction(): Promise<
  { error: string } | { queued: number }
> {
  await requireAdmin()
  if (!isAiConfigured) return { error: 'La IA no está configurada.' }
  try {
    await inboxService.queuePendingAnalysis()
    const { queued } = await inboxService.countPendingAnalysis()
    return { queued }
  } catch (error) {
    return { error: toSpanishInboxError(error) }
  }
}

/**
 * Analyzes one small batch of the queue. The client calls it repeatedly,
 * waiting out rate limits, until nothing remains.
 */
export async function drainAnalysisAction(): Promise<AnalysisDrainState> {
  await requireAdmin()
  if (!isAiConfigured) return { error: 'La IA no está configurada.' }
  try {
    const summary = await inboxService.analyzePending()
    const [{ queued }, quota] = await Promise.all([
      inboxService.countPendingAnalysis(),
      summary.rateLimited ? getAiQuotaStatus() : Promise.resolve(null),
    ])
    revalidatePath('/admin/bandeja')
    return {
      analyzed: summary.analyzed,
      drafted: summary.drafted,
      failed: summary.failed,
      remaining: queued,
      retryAt: summary.rateLimited
        ? (
            quota?.rateLimitedUntil ?? new Date(Date.now() + 60_000)
          ).toISOString()
        : null,
    }
  } catch (error) {
    return { error: toSpanishInboxError(error) }
  }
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
