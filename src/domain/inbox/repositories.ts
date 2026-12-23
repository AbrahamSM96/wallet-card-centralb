import type { InboxErrorCode } from './errors'
import type { ExtractionInput } from './prompt'
import type {
  CatalogEntry,
  ConversationChannel,
  InboxMessage,
  IntegrationKey,
  MessageDirection,
  MessageKind,
  OrderExtraction,
  ResolvedDraftSummary,
} from './types'

export type ConversationUpsert = {
  contactName: string | null
  contactPhone: string | null
  customerId: string | null
  externalId: string
}

export type NewMessage = {
  body: string
  conversationId: string
  direction: MessageDirection
  externalId: string
  kind: MessageKind
  sentAt: Date
}

export type ConversationTouch = {
  conversationId: string
  lastInboundAt: Date | null
  lastMessageAt: Date
}

/** Writes performed inside one ingestion transaction. */
export interface InboxIngestRepository {
  /** Matches a customer by the last ten digits of the phone. */
  findCustomerIdByPhone(phone: string): Promise<string | null>
  /** Returns how many rows were inserted (the rest were duplicates). */
  insertMessages(
    channel: ConversationChannel,
    rows: NewMessage[]
  ): Promise<number>
  /** Deletes messages sent before the cutoff; returns how many. */
  purgeMessagesBefore(cutoff: Date): Promise<number>
  recordSync(
    key: IntegrationKey,
    status: { at: Date; count: number; error: string | null }
  ): Promise<void>
  /** Raises `lastMessageAt` / `lastInboundAt`, never lowers them. */
  touchConversations(touches: ConversationTouch[]): Promise<void>
  /** Creates or updates conversations; returns externalId to id. */
  upsertConversations(
    channel: ConversationChannel,
    rows: ConversationUpsert[]
  ): Promise<Map<string, string>>
}

export interface InboxUnitOfWork {
  runInTransaction<T>(
    work: (repository: InboxIngestRepository) => Promise<T>
  ): Promise<T>
}

/** Conversation state the analysis policy decides on. */
export type AnalysisCandidate = {
  analysisFailedAt: Date | null
  analysisFailures: number
  analysisRequestedAt: Date | null
  analyzedThroughAt: Date | null
  id: string
  lastMessageAt: Date | null
}

export type PendingDraftUpsert = {
  conversationId: string
  extraction: OrderExtraction
  messagesFrom: Date
  messagesThrough: Date
  model: string
  summary: string
}

export type DraftForAccept = {
  contactName: string | null
  id: string
  messagesFrom: Date
  messagesThrough: Date
  status: 'accepted' | 'dismissed' | 'pending'
  summary: string
}

/** Non-transactional reads and writes used by analysis and the actions. */
export interface InboxStore {
  /**
   * Marks a pending draft accepted and fills `orders.sourceText` when empty.
   * Returns false when the draft is not pending.
   */
  acceptDraft(input: {
    adminId: string
    draftId: string
    orderId: string
    sourceText: string
    now: Date
  }): Promise<boolean>
  /**
   * Atomically claims conversations for analysis. Only ids whose lease is
   * free or expired are claimed and returned.
   */
  claimForAnalysis(
    ids: string[],
    now: Date,
    leaseUntil: Date
  ): Promise<string[]>
  /** Releases claims without touching the watermark or failure state. */
  releaseClaims(ids: string[]): Promise<void>
  /**
   * Counts a failure, stamps its time and cause, and clears the claim and the
   * request flag (so the failure backoff applies).
   */
  recordAnalysisFailure(
    conversationId: string,
    now: Date,
    code: InboxErrorCode
  ): Promise<void>
  /** Clears claim, request flag and failures; stores the watermark. */
  completeAnalysis(conversationId: string, through: Date): Promise<void>
  /** Returns false when the draft is not pending. */
  dismissDraft(draftId: string, adminId: string, now: Date): Promise<boolean>
  findDraftForAccept(draftId: string): Promise<DraftForAccept | null>
  findPendingExtraction(conversationId: string): Promise<OrderExtraction | null>
  /**
   * Conversations that are requested or have messages the model has not
   * seen; the analysis policy decides which of them are due.
   */
  listAnalysisCandidates(): Promise<AnalysisCandidate[]>
  /** Last `limit` messages, oldest first (the service trims by budget). */
  listRecentMessages(
    conversationId: string,
    limit: number
  ): Promise<InboxMessage[]>
  /** Latest resolved (accepted or dismissed) drafts, newest first. */
  listResolvedDrafts(
    conversationId: string,
    limit: number
  ): Promise<ResolvedDraftSummary[]>
  /** Sets `analysisRequestedAt`, resets failures; false when the conversation is missing. */
  requestAnalysis(conversationId: string, now: Date): Promise<boolean>
  /** Bulk `requestAnalysis`; returns how many conversations were flagged. */
  requestAnalysisMany(ids: string[], now: Date): Promise<number>
  /** Inserts or updates the single pending draft of a conversation. */
  upsertPendingDraft(draft: PendingDraftUpsert): Promise<void>
}

/** Active catalog handed to the model. */
export interface CatalogLister {
  listActive(): Promise<CatalogEntry[]>
}

/** Port to the language model. Never creates orders. */
export interface OrderExtractor {
  extract(input: ExtractionInput): Promise<OrderExtraction>
  readonly model: string
}
