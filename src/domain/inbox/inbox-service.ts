import type { LoyaltyLogger } from '@/domain/loyalty/wallet-provider'
import { phoneMatchKey } from '@/domain/orders/phone'

import {
  selectDueConversations,
  selectPendingForQueue,
} from './analysis-policy'
import { selectAnalysisWindow } from './analysis-window'
import { InboxError, type InboxErrorCode } from './errors'
import type { IngestRequest, IngestResult } from './ingest'
import { mexicoCityDateTime, transcriptCharBudget } from './prompt'
import type {
  CatalogLister,
  ConversationUpsert,
  InboxStore,
  InboxUnitOfWork,
  NewMessage,
  OrderExtractor,
} from './repositories'
import {
  ANALYSIS_BATCH_LIMIT,
  ANALYSIS_CANDIDATE_FACTOR,
  ANALYSIS_LEASE_MINUTES,
  ANALYSIS_MAX_MESSAGES,
  MESSAGE_RETENTION_DAYS,
  MIN_DRAFT_CONFIDENCE,
  RESOLVED_DRAFTS_LIMIT,
} from './types'

const DAY_MS = 86_400_000

type InboxServiceDependencies = {
  catalog: CatalogLister
  extractor: OrderExtractor | null
  logger: LoyaltyLogger
  now?: () => Date
  store: InboxStore
  unitOfWork: InboxUnitOfWork
}

/** What one analysis did to the conversation's pending draft. */
export type AnalysisOutcome = 'created' | 'no_order' | 'updated'

export type AnalysisSummary = {
  /** Conversations whose watermark advanced. */
  analyzed: number
  /** Conversations that produced or updated a draft. */
  drafted: number
  failed: number
  /** True when the provider rate limit stopped the run early. */
  rateLimited: boolean
  /** True when no extractor is configured (analysis is skipped). */
  skipped: boolean
}

/** Facade for ingesting conversations and turning them into order drafts. */
export class InboxService {
  readonly #catalog: CatalogLister
  readonly #extractor: OrderExtractor | null
  readonly #logger: LoyaltyLogger
  readonly #now: () => Date
  readonly #store: InboxStore
  readonly #unitOfWork: InboxUnitOfWork

  /**
   * Creates the inbox facade with replaceable ports.
   *
   * @param dependencies - Collaborators used by all inbox operations.
   * @param dependencies.catalog - Active catalog lister for the prompt.
   * @param dependencies.extractor - Language model port; null disables AI.
   * @param dependencies.logger - Sink for recoverable failures.
   * @param dependencies.now - Clock, replaceable in tests.
   * @param dependencies.store - Drafts, conversations and messages store.
   * @param dependencies.unitOfWork - Transaction boundary for ingestion.
   */
  constructor({
    catalog,
    extractor,
    logger,
    now,
    store,
    unitOfWork,
  }: InboxServiceDependencies) {
    this.#catalog = catalog
    this.#extractor = extractor
    this.#logger = logger
    this.#now = now ?? ((): Date => new Date())
    this.#store = store
    this.#unitOfWork = unitOfWork
  }

  /**
   * Stores a batch idempotently: conversations, messages, timestamps, sync
   * status and the 180-day purge, all in one transaction.
   *
   * @param request - Validated batch from a reader.
   */
  async ingest(request: IngestRequest): Promise<IngestResult> {
    const now = this.#now()
    const cutoff = new Date(now.getTime() - MESSAGE_RETENTION_DAYS * DAY_MS)

    const accepted = await this.#unitOfWork.runInTransaction(
      async (repository) => {
        const rows: ConversationUpsert[] = []
        for (const conversation of request.conversations) {
          const key = phoneMatchKey(conversation.contactPhone)
          rows.push({
            contactName: conversation.contactName,
            contactPhone: conversation.contactPhone,
            customerId: key
              ? await repository.findCustomerIdByPhone(key)
              : null,
            externalId: conversation.externalId,
          })
        }
        const ids = await repository.upsertConversations(request.channel, rows)

        const messages: NewMessage[] = []
        const touches = new Map<
          string,
          { lastInboundAt: Date | null; lastMessageAt: Date }
        >()
        for (const message of request.messages) {
          const conversationId = ids.get(message.conversationExternalId)
          if (!conversationId) continue
          messages.push({
            body: message.body,
            conversationId,
            direction: message.direction,
            externalId: message.externalId,
            kind: message.kind,
            sentAt: message.sentAt,
          })
          const touch = touches.get(conversationId) ?? {
            lastInboundAt: null,
            lastMessageAt: message.sentAt,
          }
          if (message.sentAt > touch.lastMessageAt) {
            touch.lastMessageAt = message.sentAt
          }
          if (
            message.direction === 'in' &&
            (!touch.lastInboundAt || message.sentAt > touch.lastInboundAt)
          ) {
            touch.lastInboundAt = message.sentAt
          }
          touches.set(conversationId, touch)
        }

        const inserted = await repository.insertMessages(
          request.channel,
          messages
        )
        await repository.touchConversations(
          [...touches].map(([conversationId, touch]) => ({
            conversationId,
            ...touch,
          }))
        )
        await repository.purgeMessagesBefore(cutoff)
        await repository.recordSync('whatsapp_sync', {
          at: now,
          count: inserted,
          error: null,
        })
        return inserted
      }
    )

    const latest = request.messages.reduce<Date | null>(
      (max, message) => (!max || message.sentAt > max ? message.sentAt : max),
      null
    )
    return {
      accepted,
      duplicates: request.messages.length - accepted,
      latestSentAt: latest ? latest.toISOString() : null,
    }
  }

  /**
   * Analyzes settled (or explicitly requested) conversations with the model
   * and upserts their pending drafts. Failures are logged and never advance
   * the conversation watermark.
   *
   * @param limit - Maximum conversations analyzed in this run.
   */
  async analyzePending(
    limit: number = ANALYSIS_BATCH_LIMIT
  ): Promise<AnalysisSummary> {
    const summary: AnalysisSummary = {
      analyzed: 0,
      drafted: 0,
      failed: 0,
      rateLimited: false,
      skipped: false,
    }
    const extractor = this.#extractor
    if (!extractor) return { ...summary, skipped: true }

    const now = this.#now()
    const candidates = selectDueConversations(
      await this.#store.listAnalysisCandidates(),
      now,
      limit * ANALYSIS_CANDIDATE_FACTOR
    )
    if (candidates.length === 0) return summary

    // Atomic DB lease: overlapping runs never analyze the same chat twice.
    const claimed = new Set(
      await this.#store.claimForAnalysis(
        candidates.map((candidate) => candidate.id),
        now,
        new Date(now.getTime() + ANALYSIS_LEASE_MINUTES * 60_000)
      )
    )
    const mine = candidates.filter((c) => claimed.has(c.id))
    const due = mine.slice(0, limit)
    await this.#store.releaseClaims(mine.slice(limit).map((c) => c.id))
    if (due.length === 0) return summary

    const catalog = await this.#catalog.listActive()
    for (const [index, conversation] of due.entries()) {
      try {
        const outcome = await this.#analyzeOne(
          extractor,
          conversation.id,
          catalog,
          now
        )
        summary.analyzed += 1
        if (outcome !== 'no_order') summary.drafted += 1
      } catch (error) {
        if (isRateLimited(error)) {
          // Not the chat's fault: keep the request flag, free the leases and
          // stop so the remaining requests do not hit the limit too.
          this.#logger.error('Inbox analysis rate limited', error)
          await this.#store.releaseClaims(due.slice(index).map((c) => c.id))
          summary.rateLimited = true
          break
        }
        summary.failed += 1
        this.#logger.error('Inbox analysis failed', error)
        await this.#store.recordAnalysisFailure(
          conversation.id,
          now,
          failureCode(error)
        )
      }
    }
    return summary
  }

  /**
   * Analyzes one conversation right away (the "Analizar ahora" button),
   * ignoring the calm rule and the failure backoff, and reports the outcome.
   *
   * @param conversationId - Conversation identifier.
   */
  async analyzeNow(conversationId: string): Promise<AnalysisOutcome> {
    const extractor = this.#extractor
    if (!extractor) {
      throw new InboxError('AI_NOT_CONFIGURED', 'No extractor configured')
    }
    // Flags the request and resets the failure count, so a lost claim still
    // gets picked up by the next background run.
    await this.requestAnalysis(conversationId)

    const now = this.#now()
    const claimed = await this.#store.claimForAnalysis(
      [conversationId],
      now,
      new Date(now.getTime() + ANALYSIS_LEASE_MINUTES * 60_000)
    )
    if (claimed.length === 0) {
      throw new InboxError(
        'ANALYSIS_IN_PROGRESS',
        `Conversation ${conversationId} is already being analyzed`
      )
    }

    try {
      return await this.#analyzeOne(
        extractor,
        conversationId,
        await this.#catalog.listActive(),
        now
      )
    } catch (error) {
      if (isRateLimited(error)) {
        this.#logger.error('Inbox analysis rate limited', error)
        await this.#store.releaseClaims([conversationId])
        throw error
      }
      this.#logger.error('Inbox analysis failed', error)
      await this.#store.recordAnalysisFailure(
        conversationId,
        now,
        failureCode(error)
      )
      throw error instanceof InboxError
        ? error
        : new InboxError('EXTRACTION_FAILED', 'Analysis failed')
    }
  }

  /**
   * Flags a conversation for analysis on the next run, ignoring the calm rule.
   *
   * @param conversationId - Conversation identifier.
   */
  async requestAnalysis(conversationId: string): Promise<void> {
    const found = await this.#store.requestAnalysis(conversationId, this.#now())
    if (!found) {
      throw new InboxError(
        'CONVERSATION_NOT_FOUND',
        `Conversation ${conversationId} not found`
      )
    }
  }

  /**
   * Flags every conversation with unseen messages (calm rule ignored) so the
   * next `analyzePending` runs drain them, and returns how many were flagged.
   */
  async queuePendingAnalysis(): Promise<number> {
    if (!this.#extractor) {
      throw new InboxError('AI_NOT_CONFIGURED', 'No extractor configured')
    }
    const now = this.#now()
    const pending = selectPendingForQueue(
      await this.#store.listAnalysisCandidates(),
      now
    )
    if (pending.length === 0) return 0
    return this.#store.requestAnalysisMany(
      pending.map((candidate) => candidate.id),
      now
    )
  }

  /**
   * Conversations waiting for analysis: already queued plus those the
   * "Analizar pendientes" button would queue.
   */
  async countPendingAnalysis(): Promise<{ pending: number; queued: number }> {
    const candidates = await this.#store.listAnalysisCandidates()
    return {
      pending: selectPendingForQueue(candidates, this.#now()).length,
      queued: candidates.filter((candidate) => candidate.analysisRequestedAt)
        .length,
    }
  }

  /**
   * Dismisses a pending draft.
   *
   * @param draftId - Draft identifier.
   * @param adminId - Administrator resolving the draft.
   */
  async dismissDraft(draftId: string, adminId: string): Promise<void> {
    const dismissed = await this.#store.dismissDraft(
      draftId,
      adminId,
      this.#now()
    )
    if (!dismissed) await this.#throwNotPending(draftId)
  }

  /**
   * Marks a pending draft accepted after its order was created and copies
   * the summary plus message range into `orders.sourceText` (when empty).
   *
   * @param draftId - Draft identifier.
   * @param orderId - Order created from the draft.
   * @param adminId - Administrator who created the order.
   */
  async acceptDraft(
    draftId: string,
    orderId: string,
    adminId: string
  ): Promise<void> {
    const draft = await this.#store.findDraftForAccept(draftId)
    if (!draft)
      throw new InboxError('DRAFT_NOT_FOUND', `Draft ${draftId} not found`)
    if (draft.status !== 'pending') {
      throw new InboxError('DRAFT_NOT_PENDING', `Draft ${draftId} is resolved`)
    }
    const accepted = await this.#store.acceptDraft({
      adminId,
      draftId,
      now: this.#now(),
      orderId,
      sourceText: buildSourceText(draft),
    })
    if (!accepted) await this.#throwNotPending(draftId)
  }

  /**
   * Runs the model over one conversation and stores the draft, if any.
   *
   * @param extractor - Language model port.
   * @param conversationId - Conversation to analyze.
   * @param catalog - Active catalog shown to the model.
   * @param now - Current instant.
   */
  async #analyzeOne(
    extractor: OrderExtractor,
    conversationId: string,
    catalog: Awaited<ReturnType<CatalogLister['listActive']>>,
    now: Date
  ): Promise<AnalysisOutcome> {
    const messages = await this.#store.listRecentMessages(
      conversationId,
      ANALYSIS_MAX_MESSAGES
    )
    const first = messages[0]
    const last = messages.at(-1)
    if (!first || !last) {
      await this.#store.completeAnalysis(conversationId, now)
      return 'no_order'
    }

    const resolvedDrafts = await this.#store.listResolvedDrafts(
      conversationId,
      RESOLVED_DRAFTS_LIMIT
    )
    const cutoff = resolvedDrafts.reduce<Date | null>(
      (max, draft) =>
        !max || draft.messagesThrough > max ? draft.messagesThrough : max,
      null
    )
    const pendingDraft = await this.#store.findPendingExtraction(conversationId)
    // The transcript gets whatever the token budget leaves after the fixed
    // parts, so long chats never exceed the provider's per-request limit.
    const budget = transcriptCharBudget({
      catalog,
      now,
      pendingDraft,
      resolvedDrafts,
    })
    const { fresh, previous } = selectAnalysisWindow(messages, cutoff, budget)
    const firstFresh = fresh[0]
    // Nothing new since the last resolved order: the model has nothing to add.
    if (cutoff && !firstFresh) {
      await this.#store.completeAnalysis(conversationId, last.sentAt)
      return 'no_order'
    }

    const extraction = await extractor.extract({
      catalog,
      messages: fresh,
      now,
      pendingDraft,
      previousMessages: previous,
      resolvedDrafts,
    })

    const isDraft =
      extraction.isOrder && extraction.confidence >= MIN_DRAFT_CONFIDENCE
    if (isDraft) {
      await this.#store.upsertPendingDraft({
        conversationId,
        extraction,
        messagesFrom: (firstFresh ?? first).sentAt,
        messagesThrough: last.sentAt,
        model: extractor.model,
        summary: extraction.summary,
      })
    }
    await this.#store.completeAnalysis(conversationId, last.sentAt)
    if (!isDraft) return 'no_order'
    return pendingDraft ? 'updated' : 'created'
  }

  /**
   * Throws the right error for a draft that could not be resolved.
   *
   * @param draftId - Draft identifier.
   */
  async #throwNotPending(draftId: string): Promise<never> {
    const draft = await this.#store.findDraftForAccept(draftId)
    throw draft
      ? new InboxError('DRAFT_NOT_PENDING', `Draft ${draftId} is resolved`)
      : new InboxError('DRAFT_NOT_FOUND', `Draft ${draftId} not found`)
  }
}

/**
 * Tells whether a failure is the provider's rate limit (never counted as an
 * analysis failure).
 *
 * @param error - Unknown failure.
 */
function isRateLimited(error: unknown): boolean {
  return error instanceof InboxError && error.code === 'AI_RATE_LIMITED'
}

/**
 * Code stored as the cause of a failed analysis.
 *
 * @param error - Failure thrown while analyzing.
 */
function failureCode(error: unknown): InboxErrorCode {
  return error instanceof InboxError ? error.code : 'EXTRACTION_FAILED'
}

/**
 * Builds the text saved in `orders.sourceText` when a draft becomes an order.
 *
 * @param draft - Draft being accepted.
 * @param draft.contactName - Contact of the conversation, if known.
 * @param draft.messagesFrom - First analyzed message time.
 * @param draft.messagesThrough - Last analyzed message time.
 * @param draft.summary - Model summary of the order.
 */
export function buildSourceText(draft: {
  contactName: string | null
  messagesFrom: Date
  messagesThrough: Date
  summary: string
}): string {
  const range = `${mexicoCityDateTime(draft.messagesFrom)} a ${mexicoCityDateTime(draft.messagesThrough)}`
  const who = draft.contactName ? ` con ${draft.contactName}` : ''
  return `Borrador de la bandeja${who} (mensajes del ${range}, hora de Ciudad de México)\n${draft.summary}`
}
