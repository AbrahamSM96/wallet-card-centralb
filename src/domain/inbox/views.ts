import type { AiQuotaStatus } from './ai-quota'
import type { InboxErrorCode } from './errors'
import type {
  ConversationChannel,
  DraftStatus,
  MessageDirection,
  MessageKind,
  OrderExtraction,
} from './types'

/** Conversation fields shown next to a draft. */
export type DraftConversation = {
  channel: ConversationChannel
  contactName: string | null
  contactPhone: string | null
  customerId: string | null
  customerName: string | null
  id: string
}

/** One draft of the inbox list. */
export type DraftRow = {
  confidence: number
  conversation: DraftConversation
  createdAt: Date
  /** Null when the stored JSON no longer matches the current schema. */
  extraction: OrderExtraction | null
  id: string
  messagesFrom: Date
  messagesThrough: Date
  status: DraftStatus
  summary: string
  updatedAt: Date
}

/** A draft with resolution details, used to prefill the order form. */
export type DraftDetail = DraftRow & {
  model: string
  orderId: string | null
  resolvedAt: Date | null
}

export type ConversationRow = {
  /** Cause of the latest failed analysis; null when it never failed. */
  analysisErrorCode: InboxErrorCode | null
  /** Consecutive AI failures; show "La IA falló al analizar este chat" when > 0. */
  analysisFailures: number
  analyzedThroughAt: Date | null
  channel: ConversationChannel
  contactName: string | null
  contactPhone: string | null
  customerId: string | null
  customerName: string | null
  id: string
  lastInboundAt: Date | null
  lastMessageAt: Date | null
  /** First 120 characters of the newest message. */
  lastMessagePreview: string | null
  pendingDraftId: string | null
}

export type MessageRow = {
  body: string
  direction: MessageDirection
  id: string
  kind: MessageKind
  sentAt: Date
}

export type ConversationDetail = {
  analysisRequestedAt: Date | null
  conversation: ConversationRow
  drafts: DraftRow[]
  /** True when older messages exist before `nextBefore`. */
  hasMore: boolean
  /** Oldest first, so the newest message is last. */
  messages: MessageRow[]
  /** Pass as `before` to load the page of older messages. */
  nextBefore: Date | null
}

export type IntegrationStatusView = {
  aiConfigured: boolean
  /** Latest provider quota; null until the first AI response. */
  aiQuota: AiQuotaStatus | null
  whatsappSync: {
    lastError: string | null
    lastSyncAt: Date | null
    lastSyncCount: number
  } | null
}

export type InboxFormState = {
  error?: string
  success?: string
}
