import { describe, expect, it } from 'vitest'

import { INGEST_MAX_MESSAGES, ingestRequestSchema } from './ingest'

const message = (index: number): Record<string, unknown> => ({
  body: `mensaje ${index}`,
  conversationExternalId: 'c1@lid',
  direction: 'in',
  externalId: `m${index}`,
  kind: 'text',
  sentAt: '2026-12-01T10:00:00.000Z',
})

describe('ingestRequestSchema', () => {
  it('parses a valid batch, defaulting the channel and truncating bodies', () => {
    const parsed = ingestRequestSchema.parse({
      conversations: [{ contactPhone: '+527711234567', externalId: 'c1@lid' }],
      messages: [{ ...message(1), body: 'a'.repeat(5000) }],
    })
    expect(parsed.channel).toBe('whatsapp')
    expect(parsed.messages[0]?.body).toHaveLength(4000)
    expect(parsed.messages[0]?.sentAt).toBeInstanceOf(Date)
    expect(parsed.conversations[0]?.contactName).toBeNull()
  })

  it('rejects more than 500 messages', () => {
    const messages = Array.from({ length: INGEST_MAX_MESSAGES + 1 }, (_, i) =>
      message(i)
    )
    expect(
      ingestRequestSchema.safeParse({
        conversations: [{ externalId: 'c1@lid' }],
        messages,
      }).success
    ).toBe(false)
  })

  it('rejects unknown conversations, bad dates and bad enums', () => {
    const base = { conversations: [{ externalId: 'c1@lid' }] }
    expect(
      ingestRequestSchema.safeParse({
        ...base,
        messages: [{ ...message(1), conversationExternalId: 'other' }],
      }).success
    ).toBe(false)
    expect(
      ingestRequestSchema.safeParse({
        ...base,
        messages: [{ ...message(1), sentAt: 'ayer' }],
      }).success
    ).toBe(false)
    expect(
      ingestRequestSchema.safeParse({
        ...base,
        messages: [{ ...message(1), direction: 'sideways' }],
      }).success
    ).toBe(false)
  })
})
