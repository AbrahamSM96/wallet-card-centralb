import type { InboxErrorCode } from '@/domain/inbox/errors'
import type {
  AnalysisCandidate,
  ConversationTouch,
  ConversationUpsert,
  DraftForAccept,
  InboxIngestRepository,
  InboxStore,
  InboxUnitOfWork,
  NewMessage,
  PendingDraftUpsert,
} from '@/domain/inbox/repositories'
import { storedExtractionSchema } from '@/domain/inbox/stored-extraction'
import type {
  ConversationChannel,
  InboxMessage,
  IntegrationKey,
  OrderExtraction,
  ResolvedDraftSummary,
} from '@/domain/inbox/types'
import type { DatabaseExecutor } from '@/infrastructure/db/client'
import { db } from '@/infrastructure/db/client'
import {
  conversations,
  customers,
  integrationStatus,
  messages,
  orderDrafts,
  orders,
} from '@/infrastructure/db/schema'
import {
  and,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from 'drizzle-orm'

const CHUNK = 200

/** Persists ingestion writes through one Drizzle executor. */
export class DrizzleInboxIngestRepository implements InboxIngestRepository {
  readonly #database: DatabaseExecutor

  /**
   * Creates the repository for one database or transaction executor.
   *
   * @param database - Drizzle executor used by every operation.
   */
  constructor(database: DatabaseExecutor) {
    this.#database = database
  }

  /**
   * Finds a customer whose phone ends with the same ten digits.
   *
   * @param phoneKey - Last ten digits of the searched phone.
   */
  async findCustomerIdByPhone(phoneKey: string): Promise<string | null> {
    const rows = await this.#database
      .select({ id: customers.id })
      .from(customers)
      .where(
        sql`right(regexp_replace(${customers.phone}, '[^0-9]', '', 'g'), 10) = ${phoneKey}`
      )
      .limit(1)
    return rows[0]?.id ?? null
  }

  /**
   * Inserts messages, skipping those already stored.
   *
   * @param channel - Channel of the batch.
   * @param rows - Messages to store.
   */
  async insertMessages(
    channel: ConversationChannel,
    rows: NewMessage[]
  ): Promise<number> {
    let inserted = 0
    for (let start = 0; start < rows.length; start += CHUNK) {
      const result = await this.#database
        .insert(messages)
        .values(
          rows.slice(start, start + CHUNK).map((row) => ({ ...row, channel }))
        )
        .onConflictDoNothing({
          target: [messages.channel, messages.externalId],
        })
        .returning({ id: messages.id })
      inserted += result.length
    }
    return inserted
  }

  /**
   * Deletes messages sent before the cutoff.
   *
   * @param cutoff - Oldest instant kept.
   */
  async purgeMessagesBefore(cutoff: Date): Promise<number> {
    const rows = await this.#database
      .delete(messages)
      .where(lt(messages.sentAt, cutoff))
      .returning({ id: messages.id })
    return rows.length
  }

  /**
   * Stores the outcome of the latest sync.
   *
   * @param key - Integration identifier.
   * @param status - Sync outcome.
   * @param status.at - Sync time.
   * @param status.count - Messages stored by the batch.
   * @param status.error - Failure message, if any.
   */
  async recordSync(
    key: IntegrationKey,
    status: { at: Date; count: number; error: string | null }
  ): Promise<void> {
    await this.#database
      .insert(integrationStatus)
      .values({
        key,
        lastError: status.error,
        lastSyncAt: status.at,
        lastSyncCount: status.count,
      })
      .onConflictDoUpdate({
        set: {
          lastError: status.error,
          lastSyncAt: status.at,
          lastSyncCount: status.count,
        },
        target: integrationStatus.key,
      })
  }

  /**
   * Raises the last-message timestamps, never lowering them.
   *
   * @param touches - Newest timestamps per conversation.
   */
  async touchConversations(touches: ConversationTouch[]): Promise<void> {
    for (const touch of touches) {
      await this.#database
        .update(conversations)
        .set({
          lastInboundAt: touch.lastInboundAt
            ? sql`greatest(${conversations.lastInboundAt}, ${touch.lastInboundAt.toISOString()}::timestamptz)`
            : conversations.lastInboundAt,
          lastMessageAt: sql`greatest(${conversations.lastMessageAt}, ${touch.lastMessageAt.toISOString()}::timestamptz)`,
        })
        .where(eq(conversations.id, touch.conversationId))
    }
  }

  /**
   * Creates or updates conversations and returns their ids by external id.
   *
   * @param channel - Channel of the batch.
   * @param rows - Conversations to upsert.
   */
  async upsertConversations(
    channel: ConversationChannel,
    rows: ConversationUpsert[]
  ): Promise<Map<string, string>> {
    const ids = new Map<string, string>()
    for (const row of rows) {
      const result = await this.#database
        .insert(conversations)
        .values({ ...row, channel })
        .onConflictDoUpdate({
          set: {
            contactName: sql`coalesce(excluded.contact_name, ${conversations.contactName})`,
            contactPhone: sql`coalesce(excluded.contact_phone, ${conversations.contactPhone})`,
            customerId: sql`coalesce(excluded.customer_id, ${conversations.customerId})`,
          },
          target: [conversations.channel, conversations.externalId],
        })
        .returning({ id: conversations.id })
      const id = result[0]?.id
      if (id) ids.set(row.externalId, id)
    }
    return ids
  }
}

/** Opens one PostgreSQL transaction for an ingestion batch. */
export class DrizzleInboxUnitOfWork implements InboxUnitOfWork {
  readonly #database: typeof db

  /**
   * Creates a unit of work around the application database singleton.
   *
   * @param database - Drizzle database client that opens transactions.
   */
  constructor(database: typeof db = db) {
    this.#database = database
  }

  /**
   * Runs the work with a transaction-scoped repository.
   *
   * @param work - Ingestion orchestration.
   */
  async runInTransaction<T>(
    work: (repository: InboxIngestRepository) => Promise<T>
  ): Promise<T> {
    return this.#database.transaction(async (transaction) =>
      work(new DrizzleInboxIngestRepository(transaction))
    )
  }
}

/** Drafts, analysis queue and conversation flags stored in PostgreSQL. */
export class DrizzleInboxStore implements InboxStore {
  readonly #database: typeof db

  /**
   * Creates the store around the application database singleton.
   *
   * @param database - Drizzle database client.
   */
  constructor(database: typeof db = db) {
    this.#database = database
  }

  /**
   * Accepts a pending draft and fills the order source text when empty.
   *
   * @param input - Draft, order, admin and source text.
   * @param input.adminId - Administrator who created the order.
   * @param input.draftId - Draft being accepted.
   * @param input.now - Resolution time.
   * @param input.orderId - Order created from the draft.
   * @param input.sourceText - Text copied into `orders.sourceText`.
   */
  async acceptDraft(input: {
    adminId: string
    draftId: string
    now: Date
    orderId: string
    sourceText: string
  }): Promise<boolean> {
    return this.#database.transaction(async (transaction) => {
      const rows = await transaction
        .update(orderDrafts)
        .set({
          orderId: input.orderId,
          resolvedAt: input.now,
          resolvedByAdminId: input.adminId,
          status: 'accepted',
        })
        .where(
          and(
            eq(orderDrafts.id, input.draftId),
            eq(orderDrafts.status, 'pending')
          )
        )
        .returning({ id: orderDrafts.id })
      if (rows.length === 0) return false
      await transaction
        .update(orders)
        .set({ sourceText: input.sourceText })
        .where(and(eq(orders.id, input.orderId), isNull(orders.sourceText)))
      return true
    })
  }

  /**
   * Atomically claims conversations whose lease is free or expired.
   *
   * @param ids - Candidate conversation ids.
   * @param now - Current instant.
   * @param leaseUntil - Lease expiry for the claimed rows.
   */
  async claimForAnalysis(
    ids: string[],
    now: Date,
    leaseUntil: Date
  ): Promise<string[]> {
    if (ids.length === 0) return []
    const rows = await this.#database
      .update(conversations)
      .set({ analysisClaimedUntil: leaseUntil })
      .where(
        and(
          inArray(conversations.id, ids),
          or(
            isNull(conversations.analysisClaimedUntil),
            lt(conversations.analysisClaimedUntil, now)
          )
        )
      )
      .returning({ id: conversations.id })
    return rows.map((row) => row.id)
  }

  /**
   * Releases claims taken but not used.
   *
   * @param ids - Conversation ids to release.
   */
  async releaseClaims(ids: string[]): Promise<void> {
    if (ids.length === 0) return
    await this.#database
      .update(conversations)
      .set({ analysisClaimedUntil: null })
      .where(inArray(conversations.id, ids))
  }

  /**
   * Counts a failed analysis and clears the claim.
   *
   * @param conversationId - Conversation identifier.
   * @param now - Failure time.
   * @param code - Cause of the failure, shown in the conversation.
   */
  async recordAnalysisFailure(
    conversationId: string,
    now: Date,
    code: InboxErrorCode
  ): Promise<void> {
    await this.#database
      .update(conversations)
      .set({
        analysisClaimedUntil: null,
        analysisErrorCode: code,
        analysisFailedAt: now,
        analysisFailures: sql`${conversations.analysisFailures} + 1`,
        analysisRequestedAt: null,
      })
      .where(eq(conversations.id, conversationId))
  }

  /**
   * Stores the analysis watermark and clears the request flag.
   *
   * @param conversationId - Conversation identifier.
   * @param through - Sent time of the newest message the model saw.
   */
  async completeAnalysis(conversationId: string, through: Date): Promise<void> {
    await this.#database
      .update(conversations)
      .set({
        analysisClaimedUntil: null,
        analysisErrorCode: null,
        analysisFailedAt: null,
        analysisFailures: 0,
        analysisRequestedAt: null,
        analyzedThroughAt: through,
      })
      .where(eq(conversations.id, conversationId))
  }

  /**
   * Dismisses a pending draft.
   *
   * @param draftId - Draft identifier.
   * @param adminId - Administrator resolving it.
   * @param now - Resolution time.
   */
  async dismissDraft(
    draftId: string,
    adminId: string,
    now: Date
  ): Promise<boolean> {
    const rows = await this.#database
      .update(orderDrafts)
      .set({ resolvedAt: now, resolvedByAdminId: adminId, status: 'dismissed' })
      .where(
        and(eq(orderDrafts.id, draftId), eq(orderDrafts.status, 'pending'))
      )
      .returning({ id: orderDrafts.id })
    return rows.length > 0
  }

  /**
   * Lists conversations that are requested or have unseen messages.
   */
  async listAnalysisCandidates(): Promise<AnalysisCandidate[]> {
    return this.#database
      .select({
        analysisFailedAt: conversations.analysisFailedAt,
        analysisFailures: conversations.analysisFailures,
        analysisRequestedAt: conversations.analysisRequestedAt,
        analyzedThroughAt: conversations.analyzedThroughAt,
        id: conversations.id,
        lastMessageAt: conversations.lastMessageAt,
      })
      .from(conversations)
      .where(
        or(
          isNotNull(conversations.analysisRequestedAt),
          and(
            isNotNull(conversations.lastMessageAt),
            or(
              isNull(conversations.analyzedThroughAt),
              sql`${conversations.lastMessageAt} > ${conversations.analyzedThroughAt}`
            )
          )
        )
      )
  }

  /**
   * Loads the data needed to accept a draft.
   *
   * @param draftId - Draft identifier.
   */
  async findDraftForAccept(draftId: string): Promise<DraftForAccept | null> {
    const rows = await this.#database
      .select({
        contactName: conversations.contactName,
        id: orderDrafts.id,
        messagesFrom: orderDrafts.messagesFrom,
        messagesThrough: orderDrafts.messagesThrough,
        status: orderDrafts.status,
        summary: orderDrafts.summary,
      })
      .from(orderDrafts)
      .innerJoin(
        conversations,
        eq(conversations.id, orderDrafts.conversationId)
      )
      .where(eq(orderDrafts.id, draftId))
      .limit(1)
    return rows[0] ?? null
  }

  /**
   * Reads the validated extraction of the pending draft, if any.
   *
   * @param conversationId - Conversation identifier.
   */
  async findPendingExtraction(
    conversationId: string
  ): Promise<OrderExtraction | null> {
    const rows = await this.#database
      .select({ extraction: orderDrafts.extraction })
      .from(orderDrafts)
      .where(
        and(
          eq(orderDrafts.conversationId, conversationId),
          eq(orderDrafts.status, 'pending')
        )
      )
      .limit(1)
    const parsed = storedExtractionSchema.safeParse(rows[0]?.extraction)
    return parsed.success ? parsed.data : null
  }

  /**
   * Reads the newest messages of a conversation, oldest first.
   *
   * @param conversationId - Conversation identifier.
   * @param limit - Maximum messages returned.
   */
  async listRecentMessages(
    conversationId: string,
    limit: number
  ): Promise<InboxMessage[]> {
    const rows = await this.#database
      .select({
        body: messages.body,
        direction: messages.direction,
        kind: messages.kind,
        sentAt: messages.sentAt,
      })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.sentAt))
      .limit(limit)
    return rows.reverse()
  }

  /**
   * Reads the latest accepted or dismissed drafts, newest first.
   *
   * @param conversationId - Conversation identifier.
   * @param limit - Maximum drafts returned.
   */
  async listResolvedDrafts(
    conversationId: string,
    limit: number
  ): Promise<ResolvedDraftSummary[]> {
    const rows = await this.#database
      .select({
        messagesThrough: orderDrafts.messagesThrough,
        orderNumber: orders.orderNumber,
        status: orderDrafts.status,
        summary: orderDrafts.summary,
      })
      .from(orderDrafts)
      .leftJoin(orders, eq(orders.id, orderDrafts.orderId))
      .where(
        and(
          eq(orderDrafts.conversationId, conversationId),
          inArray(orderDrafts.status, ['accepted', 'dismissed'])
        )
      )
      .orderBy(desc(orderDrafts.messagesThrough))
      .limit(limit)
    return rows.flatMap((row) =>
      row.status === 'pending'
        ? []
        : [
            {
              messagesThrough: row.messagesThrough,
              orderNumber: row.status === 'accepted' ? row.orderNumber : null,
              status: row.status,
              summary: row.summary,
            },
          ]
    )
  }

  /**
   * Flags a conversation for analysis.
   *
   * @param conversationId - Conversation identifier.
   * @param now - Request time.
   */
  async requestAnalysis(conversationId: string, now: Date): Promise<boolean> {
    const rows = await this.#database
      .update(conversations)
      .set({
        analysisErrorCode: null,
        analysisFailedAt: null,
        analysisFailures: 0,
        analysisRequestedAt: now,
      })
      .where(eq(conversations.id, conversationId))
      .returning({ id: conversations.id })
    return rows.length > 0
  }

  /**
   * Flags many conversations for analysis and resets their failure state.
   *
   * @param ids - Conversation identifiers.
   * @param now - Request time.
   */
  async requestAnalysisMany(ids: string[], now: Date): Promise<number> {
    if (ids.length === 0) return 0
    const rows = await this.#database
      .update(conversations)
      .set({
        analysisErrorCode: null,
        analysisFailedAt: null,
        analysisFailures: 0,
        analysisRequestedAt: now,
      })
      .where(inArray(conversations.id, ids))
      .returning({ id: conversations.id })
    return rows.length
  }

  /**
   * Inserts the pending draft or updates the existing one.
   *
   * @param draft - Analysis result and the analyzed message range.
   */
  async upsertPendingDraft(draft: PendingDraftUpsert): Promise<void> {
    await this.#database
      .insert(orderDrafts)
      .values({
        confidence: draft.extraction.confidence,
        conversationId: draft.conversationId,
        extraction: draft.extraction,
        messagesFrom: draft.messagesFrom,
        messagesThrough: draft.messagesThrough,
        model: draft.model,
        summary: draft.summary,
      })
      .onConflictDoUpdate({
        set: {
          confidence: draft.extraction.confidence,
          extraction: draft.extraction,
          messagesFrom: sql`least(${orderDrafts.messagesFrom}, excluded.messages_from)`,
          messagesThrough: draft.messagesThrough,
          model: draft.model,
          summary: draft.summary,
          updatedAt: new Date(),
        },
        target: orderDrafts.conversationId,
        targetWhere: sql`${orderDrafts.status} = 'pending'`,
      })
  }
}
