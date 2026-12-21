import type { AiQuotaStatus } from '@/domain/inbox/ai-quota'
import { storedExtractionSchema } from '@/domain/inbox/stored-extraction'
import type { ConversationChannel, DraftStatus } from '@/domain/inbox/types'
import type {
  ConversationDetail,
  ConversationRow,
  DraftDetail,
  DraftRow,
  IntegrationStatusView,
} from '@/domain/inbox/views'
import { db } from '@/infrastructure/db/client'
import {
  aiQuotaStatus,
  conversations,
  customers,
  integrationStatus,
  messages,
  orderDrafts,
} from '@/infrastructure/db/schema'
import { isAiConfigured } from '@/infrastructure/inbox-service'
import { normalizeCustomerSearch } from '@/lib/customer-search'
import { and, count, desc, eq, ilike, lt, or, sql } from 'drizzle-orm'

const DRAFT_LIST_LIMIT = 200
const CONVERSATION_LIST_LIMIT = 100
const MESSAGE_PAGE_SIZE = 50
const PREVIEW_LENGTH = 120

const draftColumns = {
  channel: conversations.channel,
  confidence: orderDrafts.confidence,
  contactName: conversations.contactName,
  contactPhone: conversations.contactPhone,
  conversationId: orderDrafts.conversationId,
  createdAt: orderDrafts.createdAt,
  customerId: conversations.customerId,
  customerName: customers.name,
  extraction: orderDrafts.extraction,
  id: orderDrafts.id,
  messagesFrom: orderDrafts.messagesFrom,
  messagesThrough: orderDrafts.messagesThrough,
  model: orderDrafts.model,
  orderId: orderDrafts.orderId,
  resolvedAt: orderDrafts.resolvedAt,
  status: orderDrafts.status,
  summary: orderDrafts.summary,
  updatedAt: orderDrafts.updatedAt,
}

type DraftQueryRow = {
  channel: ConversationChannel
  confidence: number
  contactName: string | null
  contactPhone: string | null
  conversationId: string
  createdAt: Date
  customerId: string | null
  customerName: string | null
  extraction: unknown
  id: string
  messagesFrom: Date
  messagesThrough: Date
  status: DraftStatus
  summary: string
  updatedAt: Date
}

/**
 * Maps a joined draft row to the panel view, validating the stored JSON.
 *
 * @param row - Draft joined with its conversation and customer.
 */
function toDraftRow(row: DraftQueryRow): DraftRow {
  const extraction = storedExtractionSchema.safeParse(row.extraction)
  return {
    confidence: row.confidence,
    conversation: {
      channel: row.channel,
      contactName: row.contactName,
      contactPhone: row.contactPhone,
      customerId: row.customerId,
      customerName: row.customerName,
      id: row.conversationId,
    },
    createdAt: row.createdAt,
    extraction: extraction.success ? extraction.data : null,
    id: row.id,
    messagesFrom: row.messagesFrom,
    messagesThrough: row.messagesThrough,
    status: row.status,
    summary: row.summary,
    updatedAt: row.updatedAt,
  }
}

/**
 * Lists drafts of one status, newest first.
 *
 * @param status - Draft status to list.
 */
export async function listDrafts(status: DraftStatus): Promise<DraftRow[]> {
  const rows = await db
    .select(draftColumns)
    .from(orderDrafts)
    .innerJoin(conversations, eq(conversations.id, orderDrafts.conversationId))
    .leftJoin(customers, eq(customers.id, conversations.customerId))
    .where(eq(orderDrafts.status, status))
    .orderBy(desc(orderDrafts.createdAt))
    .limit(DRAFT_LIST_LIMIT)
  return rows.map((row) => toDraftRow(row))
}

/**
 * Loads one draft with its conversation, or null when it does not exist.
 *
 * @param id - Draft identifier.
 */
export async function getDraft(id: string): Promise<DraftDetail | null> {
  const rows = await db
    .select(draftColumns)
    .from(orderDrafts)
    .innerJoin(conversations, eq(conversations.id, orderDrafts.conversationId))
    .leftJoin(customers, eq(customers.id, conversations.customerId))
    .where(eq(orderDrafts.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  return {
    ...toDraftRow(row),
    model: row.model,
    orderId: row.orderId,
    resolvedAt: row.resolvedAt,
  }
}

const conversationColumns = {
  analysisFailures: conversations.analysisFailures,
  analysisRequestedAt: conversations.analysisRequestedAt,
  analyzedThroughAt: conversations.analyzedThroughAt,
  channel: conversations.channel,
  contactName: conversations.contactName,
  contactPhone: conversations.contactPhone,
  customerId: conversations.customerId,
  customerName: customers.name,
  id: conversations.id,
  lastInboundAt: conversations.lastInboundAt,
  lastMessageAt: conversations.lastMessageAt,
  lastMessagePreview: sql<string | null>`(
    select left(${messages.body}, ${PREVIEW_LENGTH}) from ${messages}
    where ${messages.conversationId} = ${conversations.id}
    order by ${messages.sentAt} desc limit 1
  )`,
  pendingDraftId: sql<string | null>`(
    select ${orderDrafts.id} from ${orderDrafts}
    where ${orderDrafts.conversationId} = ${conversations.id}
      and ${orderDrafts.status} = 'pending' limit 1
  )`,
}

/**
 * Lists conversations, newest activity first, optionally filtered by name
 * or phone.
 *
 * @param query - Free text matched against contact name and phone digits.
 */
export async function listConversations(
  query = ''
): Promise<ConversationRow[]> {
  const { escapedQuery, phoneDigits } = normalizeCustomerSearch(query)
  const filters = escapedQuery
    ? or(
        ilike(conversations.contactName, `%${escapedQuery}%`),
        ilike(customers.name, `%${escapedQuery}%`),
        phoneDigits
          ? sql`regexp_replace(coalesce(${conversations.contactPhone}, ''), '[^0-9]', '', 'g') like ${`%${phoneDigits}%`}`
          : undefined
      )
    : undefined

  const rows = await db
    .select(conversationColumns)
    .from(conversations)
    .leftJoin(customers, eq(customers.id, conversations.customerId))
    .where(filters)
    .orderBy(sql`${conversations.lastMessageAt} desc nulls last`)
    .limit(CONVERSATION_LIST_LIMIT)
  return rows
}

/**
 * Loads a conversation with one page of messages (oldest first within the
 * page, so the newest message is last) and its drafts.
 *
 * @param id - Conversation identifier.
 * @param before - Load messages sent strictly before this instant.
 */
export async function getConversation(
  id: string,
  before?: Date
): Promise<ConversationDetail | null> {
  const rows = await db
    .select(conversationColumns)
    .from(conversations)
    .leftJoin(customers, eq(customers.id, conversations.customerId))
    .where(eq(conversations.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return null

  const page = await db
    .select({
      body: messages.body,
      direction: messages.direction,
      id: messages.id,
      kind: messages.kind,
      sentAt: messages.sentAt,
    })
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, id),
        before ? lt(messages.sentAt, before) : undefined
      )
    )
    .orderBy(desc(messages.sentAt))
    .limit(MESSAGE_PAGE_SIZE + 1)
  const hasMore = page.length > MESSAGE_PAGE_SIZE
  const visible = page.slice(0, MESSAGE_PAGE_SIZE).reverse()

  const draftRows = await db
    .select(draftColumns)
    .from(orderDrafts)
    .innerJoin(conversations, eq(conversations.id, orderDrafts.conversationId))
    .leftJoin(customers, eq(customers.id, conversations.customerId))
    .where(eq(orderDrafts.conversationId, id))
    .orderBy(desc(orderDrafts.createdAt))

  const { analysisRequestedAt, ...conversation } = row
  return {
    analysisRequestedAt,
    conversation,
    drafts: draftRows.map((draft) => toDraftRow(draft)),
    hasMore,
    messages: visible,
    nextBefore: hasMore ? (visible[0]?.sentAt ?? null) : null,
  }
}

/** Counts drafts waiting for review (navigation badge). */
export async function countPendingDrafts(): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(orderDrafts)
    .where(eq(orderDrafts.status, 'pending'))
  return rows[0]?.total ?? 0
}

/** Reads the latest AI quota snapshot; null before the first AI response. */
export async function getAiQuotaStatus(): Promise<AiQuotaStatus | null> {
  const rows = await db
    .select()
    .from(aiQuotaStatus)
    .where(eq(aiQuotaStatus.key, 'default'))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  const { key: _key, ...status } = row
  return status
}

/** Reports the last WhatsApp sync, AI quota and whether the AI is configured. */
export async function getIntegrationStatus(): Promise<IntegrationStatusView> {
  const rows = await db
    .select()
    .from(integrationStatus)
    .where(eq(integrationStatus.key, 'whatsapp_sync'))
    .limit(1)
  const row = rows[0]
  return {
    aiConfigured: isAiConfigured,
    aiQuota: await getAiQuotaStatus(),
    whatsappSync: row
      ? {
          lastError: row.lastError,
          lastSyncAt: row.lastSyncAt,
          lastSyncCount: row.lastSyncCount,
          requestedAt: row.syncRequestedAt,
          startedAt: row.syncStartedAt,
        }
      : null,
  }
}
