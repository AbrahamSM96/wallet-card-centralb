import type {
  OrderFulfillment,
  OrderItemAttributes,
  PaymentMethod,
} from '@/domain/orders/types'

export const CONVERSATION_CHANNELS = [
  'whatsapp',
  'instagram',
  'facebook',
] as const
/** A draft the admin already accepted or dismissed, shown to the model. */
export type ResolvedDraftSummary = {
  messagesThrough: Date
  /** Order number for accepted drafts; null when dismissed. */
  orderNumber: string | null
  status: 'accepted' | 'dismissed'
  summary: string
}

export type ConversationChannel = (typeof CONVERSATION_CHANNELS)[number]

export const MESSAGE_DIRECTIONS = ['in', 'out'] as const
export type MessageDirection = (typeof MESSAGE_DIRECTIONS)[number]

export const MESSAGE_KINDS = ['text', 'media'] as const
export type MessageKind = (typeof MESSAGE_KINDS)[number]

export const DRAFT_STATUSES = ['pending', 'accepted', 'dismissed'] as const
export type DraftStatus = (typeof DRAFT_STATUSES)[number]

export const INTEGRATION_KEYS = ['google_calendar', 'whatsapp_sync'] as const
export type IntegrationKey = (typeof INTEGRATION_KEYS)[number]

/** Longest message body kept; longer text is truncated on ingestion. */
export const MAX_MESSAGE_BODY = 4000

/** Messages older than this many days are purged on every ingestion. */
export const MESSAGE_RETENTION_DAYS = 180

/** Minutes of silence after which a conversation counts as settled. */
export const CONVERSATION_CALM_MINUTES = 15

/** Conversations analyzed per run (free tier: about 8k tokens per minute). */
export const ANALYSIS_BATCH_LIMIT = 2

/**
 * Conversations whose last message is older than this are not analyzed
 * automatically (an explicit request still works), so a first sync does not
 * spend the AI quota on stale chats.
 */
export const ANALYSIS_MAX_AGE_DAYS = 14

/** Seconds-free lease: minutes an analysis claim blocks other runs. */
export const ANALYSIS_LEASE_MINUTES = 5

/** Extra candidates selected per slot so lost claim races still fill them. */
export const ANALYSIS_CANDIDATE_FACTOR = 3

/** Failures after which a conversation is skipped until new messages. */
export const ANALYSIS_MAX_FAILURES = 3

/** Base backoff in minutes; doubles with every consecutive failure. */
export const ANALYSIS_BACKOFF_MINUTES = 15

/**
 * Input tokens per request (system prompt, catalog, draft and transcript).
 * With the 1200 output tokens it stays under a 6000 tokens-per-minute plan;
 * larger requests are rejected by the provider with a 413.
 */
export const ANALYSIS_INPUT_TOKEN_BUDGET = 4500
/** Characters per token used to estimate prompt size without a tokenizer. */
export const CHARS_PER_TOKEN = 3
/** Transcript characters always allowed, whatever the fixed parts cost. */
export const ANALYSIS_MIN_TRANSCRIPT_CHARS = 1500
/** Hard cap of messages shown to the model (and fetched from the store). */
export const ANALYSIS_MAX_MESSAGES = 150
/** Already processed messages kept as context before the first new one. */
export const PREVIOUS_MESSAGES_LIMIT = 10
/** Accepted or dismissed drafts listed to the model. */
export const RESOLVED_DRAFTS_LIMIT = 5

/** Drafts below this confidence are never stored. */
export const MIN_DRAFT_CONFIDENCE = 0.5

/** One line the model detected; money is in pesos, never totals. */
export type ExtractedItem = {
  attributes: OrderItemAttributes | null
  name: string
  /** Null when the model did not match a catalog product. */
  productId: string | null
  quantity: number
  unitPricePesos: number | null
}

/** Validated model output; every optional field is an explicit null. */
export type OrderExtraction = {
  address: string | null
  confidence: number
  contactName: string | null
  deliveryDate: string | null
  deliveryTime: string | null
  depositMethod: PaymentMethod | null
  depositPesos: number | null
  fulfillment: OrderFulfillment | null
  isOrder: boolean
  items: ExtractedItem[]
  notes: string | null
  /** Delivery fee charged to the customer, in pesos. */
  shippingPesos: number | null
  summary: string
}

/** Compact catalog line handed to the model. */
export type CatalogEntry = {
  id: string
  name: string
}

export type InboxMessage = {
  body: string
  direction: MessageDirection
  kind: MessageKind
  sentAt: Date
}
