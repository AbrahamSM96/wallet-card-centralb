import { INGEST_MAX_MESSAGES } from './ingest'
import type { MessageDirection, MessageKind } from './types'
import { MAX_MESSAGE_BODY } from './types'

/** Seconds between 1970-01-01 (Unix) and 2001-01-01 (Core Data). */
export const APPLE_EPOCH_OFFSET_SECONDS = 978_307_200

/** Approximate request size kept below the server limit of 2 MB. */
export const BATCH_MAX_BYTES = 1_500_000

const MEDIA_MARKERS: Readonly<Record<number, string>> = {
  1: '[imagen]',
  15: '[sticker]',
  2: '[video]',
  3: '[audio]',
  5: '[ubicación]',
  8: '[documento]',
}

/** Row of `ZWACHATSESSION` joined with the fields the reader needs. */
export type WaSessionRow = {
  contactJid: string | null
  partnerName: string | null
  sessionType: number | null
}

/** Row of `ZWAMESSAGE` joined with its chat session. */
export type WaMessageRow = {
  contactJid: string | null
  isFromMe: number | null
  /** Seconds since 2001-01-01. */
  messageDate: number | null
  messageType: number | null
  partnerName: string | null
  sessionType: number | null
  stanzaId: string | null
  text: string | null
}

export type PayloadConversation = {
  contactName?: string
  contactPhone?: string
  externalId: string
}

export type PayloadMessage = {
  body: string
  conversationExternalId: string
  direction: MessageDirection
  externalId: string
  kind: MessageKind
  sentAt: string
}

export type IngestPayload = {
  /** False on all but the last batch of a run; the server defaults to true. */
  analyze?: boolean
  channel: 'whatsapp'
  conversations: PayloadConversation[]
  messages: PayloadMessage[]
}

/**
 * Converts Core Data seconds (since 2001) into a `Date`.
 *
 * @param seconds - Core Data timestamp.
 */
export function appleSecondsToDate(seconds: number): Date {
  return new Date((seconds + APPLE_EPOCH_OFFSET_SECONDS) * 1000)
}

/**
 * Converts a `Date` into Core Data seconds (since 2001).
 *
 * @param date - Instant to convert.
 */
export function dateToAppleSeconds(date: Date): number {
  return date.getTime() / 1000 - APPLE_EPOCH_OFFSET_SECONDS
}

/**
 * Tells whether a JID is a private 1-to-1 chat (never groups, statuses,
 * broadcast lists or channels).
 *
 * @param jid - Chat JID from `ZCONTACTJID`.
 */
export function isOneToOneJid(jid: string | null): jid is string {
  if (!jid) return false
  return jid.endsWith('@lid') || jid.endsWith('@s.whatsapp.net')
}

/**
 * Normalizes a raw phone into `+52XXXXXXXXXX` (Mexico, the old `521` prefix
 * is dropped). Other countries keep their digits with a leading `+`.
 * Returns null when there are too few digits to be a phone.
 *
 * @param raw - Phone digits, optionally with `+`, spaces or a JID suffix.
 */
export function normalizeWhatsAppPhone(raw: string | null): string | null {
  const digits = (raw ?? '').split('@')[0]?.replaceAll(/\D/g, '') ?? ''
  if (digits.length === 13 && digits.startsWith('521')) {
    return `+52${digits.slice(3)}`
  }
  if (digits.length === 12 && digits.startsWith('52')) return `+${digits}`
  if (digits.length === 10) return `+52${digits}`
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`
  return null
}

/**
 * Keys a LID or JID by its user part so lookups ignore the domain suffix.
 *
 * @param identifier - Raw identifier from either database.
 */
function lidKey(identifier: string): string {
  return (identifier.split('@')[0] ?? '').split(':')[0] ?? ''
}

/**
 * Builds the LID to phone lookup from `ZWAZACCOUNT` rows.
 *
 * @param rows - `ZIDENTIFIER` / `ZPHONENUMBER` pairs.
 */
export function buildLidPhoneMap(
  rows: ReadonlyArray<{ identifier: string | null; phone: string | null }>
): Map<string, string> {
  const map = new Map<string, string>()
  for (const row of rows) {
    const phone = normalizeWhatsAppPhone(row.phone)
    if (row.identifier && phone) map.set(lidKey(row.identifier), phone)
  }
  return map
}

/**
 * Resolves the phone of a chat: the JID itself for `@s.whatsapp.net`, the
 * LID table for `@lid`.
 *
 * @param jid - Chat JID.
 * @param lidPhones - Lookup built by `buildLidPhoneMap`.
 */
export function phoneFromJid(
  jid: string,
  lidPhones: ReadonlyMap<string, string>
): string | null {
  if (jid.endsWith('@s.whatsapp.net')) {
    return normalizeWhatsAppPhone(lidKey(jid))
  }
  return lidPhones.get(lidKey(jid)) ?? null
}

/**
 * Maps one message row into the ingest shape, or null when it must be
 * ignored (system rows, empty media-less rows, missing ids or dates).
 *
 * @param row - Message joined with its session.
 */
export function mapMessageRow(row: WaMessageRow): PayloadMessage | null {
  if (!isOneToOneJid(row.contactJid) || row.sessionType !== 0) return null
  if (!row.stanzaId || row.messageDate === null) return null

  const text = (row.text ?? '').trim()
  const type = row.messageType ?? -1
  let kind: MessageKind
  let body: string
  if (text) {
    kind = 'text'
    body = text
  } else if (type in MEDIA_MARKERS) {
    kind = 'media'
    body = MEDIA_MARKERS[type] ?? ''
  } else {
    return null
  }

  return {
    body: body.slice(0, MAX_MESSAGE_BODY),
    conversationExternalId: row.contactJid,
    direction: row.isFromMe === 1 ? 'out' : 'in',
    externalId: row.stanzaId,
    kind,
    sentAt: appleSecondsToDate(row.messageDate).toISOString(),
  }
}

/**
 * Maps message rows into one payload, ordered by date, with the
 * conversations they reference.
 *
 * @param rows - Message rows joined with their sessions.
 * @param lidPhones - Lookup built by `buildLidPhoneMap`.
 */
export function buildPayload(
  rows: readonly WaMessageRow[],
  lidPhones: ReadonlyMap<string, string>
): IngestPayload {
  const conversations = new Map<string, PayloadConversation>()
  const messages: PayloadMessage[] = []

  for (const row of rows) {
    const message = mapMessageRow(row)
    if (!message) continue
    messages.push(message)
    if (!conversations.has(message.conversationExternalId)) {
      const name = row.partnerName?.trim()
      const phone = phoneFromJid(message.conversationExternalId, lidPhones)
      conversations.set(message.conversationExternalId, {
        externalId: message.conversationExternalId,
        ...(name ? { contactName: name.slice(0, 200) } : {}),
        ...(phone ? { contactPhone: phone } : {}),
      })
    }
  }

  messages.sort((a, b) => a.sentAt.localeCompare(b.sentAt))
  return {
    channel: 'whatsapp',
    conversations: [...conversations.values()],
    messages,
  }
}

/**
 * Splits a payload into requests below the message-count and byte limits,
 * keeping date order and including each message's conversation.
 *
 * @param payload - Full payload ordered by date.
 * @param maxMessages - Messages per request.
 * @param maxBytes - Approximate serialized size per request.
 */
export function chunkPayload(
  payload: IngestPayload,
  maxMessages: number = INGEST_MAX_MESSAGES,
  maxBytes: number = BATCH_MAX_BYTES
): IngestPayload[] {
  const byId = new Map(
    payload.conversations.map((conversation) => [
      conversation.externalId,
      conversation,
    ])
  )
  const chunks: IngestPayload[] = []
  let current: PayloadMessage[] = []
  let size = 0

  // Closes the current chunk with the conversations its messages reference.
  /** Closes the current chunk. */
  const flush = (): void => {
    if (current.length === 0) return
    const ids = new Set(current.map((m) => m.conversationExternalId))
    chunks.push({
      channel: 'whatsapp',
      conversations: [...ids].flatMap((id) => {
        const conversation = byId.get(id)
        return conversation ? [conversation] : []
      }),
      messages: current,
    })
    current = []
    size = 0
  }

  for (const message of payload.messages) {
    const weight = new TextEncoder().encode(message.body).length + 300
    if (current.length >= maxMessages || size + weight > maxBytes) flush()
    current.push(message)
    size += weight
  }
  flush()
  return chunks
}

export type PayloadSummary = {
  chats: number
  chatsWithPhone: number
  firstSentAt: string | null
  lastSentAt: string | null
  media: number
  messages: number
  text: number
}

/**
 * Counts what a payload contains without exposing any content.
 *
 * @param payload - Mapped payload.
 */
export function summarizePayload(payload: IngestPayload): PayloadSummary {
  const dates = payload.messages.map((message) => message.sentAt).sort()
  return {
    chats: payload.conversations.length,
    chatsWithPhone: payload.conversations.filter((c) => c.contactPhone).length,
    firstSentAt: dates[0] ?? null,
    lastSentAt: dates.at(-1) ?? null,
    media: payload.messages.filter((m) => m.kind === 'media').length,
    messages: payload.messages.length,
    text: payload.messages.filter((m) => m.kind === 'text').length,
  }
}
