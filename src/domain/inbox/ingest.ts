import { z } from 'zod'

import {
  CONVERSATION_CHANNELS,
  MAX_MESSAGE_BODY,
  MESSAGE_DIRECTIONS,
  MESSAGE_KINDS,
} from './types'

export const INGEST_MAX_MESSAGES = 500
export const INGEST_MAX_CONVERSATIONS = 500
export const INGEST_MAX_BYTES = 2 * 1024 * 1024

/**
 * Builds a trimmed optional string where blank or missing means null.
 *
 * @param max - Maximum length accepted.
 */
const optionalString = (max: number): z.ZodType<string | null> =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value ? value : null))

const ingestConversationSchema = z.object({
  contactName: optionalString(200),
  contactPhone: optionalString(24),
  externalId: z.string().trim().min(1).max(200),
})

const ingestMessageSchema = z.object({
  body: z
    .string()
    .max(100_000)
    .transform((value) => value.slice(0, MAX_MESSAGE_BODY)),
  conversationExternalId: z.string().trim().min(1).max(200),
  direction: z.enum(MESSAGE_DIRECTIONS),
  externalId: z.string().trim().min(1).max(200),
  kind: z.enum(MESSAGE_KINDS),
  sentAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value)),
})

/** Batch posted by a reader: one channel, conversations plus messages. */
export const ingestRequestSchema = z
  .object({
    // Only the last batch of a reader run needs to trigger analysis.
    analyze: z.boolean().default(true),
    channel: z.enum(CONVERSATION_CHANNELS).default('whatsapp'),
    conversations: z
      .array(ingestConversationSchema)
      .max(INGEST_MAX_CONVERSATIONS),
    messages: z.array(ingestMessageSchema).max(INGEST_MAX_MESSAGES),
  })
  .superRefine((batch, context) => {
    const known = new Set(
      batch.conversations.map((conversation) => conversation.externalId)
    )
    for (const [index, message] of batch.messages.entries()) {
      if (!known.has(message.conversationExternalId)) {
        context.addIssue({
          code: 'custom',
          message: 'Message references a conversation missing from the batch.',
          path: ['messages', index, 'conversationExternalId'],
        })
      }
    }
  })

export type IngestRequest = z.output<typeof ingestRequestSchema>

export type IngestResult = {
  accepted: number
  duplicates: number
  /** ISO timestamp of the newest message in the batch; the reader cursor. */
  latestSentAt: string | null
}
