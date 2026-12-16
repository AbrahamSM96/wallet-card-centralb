import { describe, expect, it } from 'vitest'

import {
  appleSecondsToDate,
  buildLidPhoneMap,
  buildPayload,
  chunkPayload,
  dateToAppleSeconds,
  isOneToOneJid,
  mapMessageRow,
  normalizeWhatsAppPhone,
  phoneFromJid,
  summarizePayload,
  type WaMessageRow,
} from './whatsapp-mac'

const baseRow: WaMessageRow = {
  contactJid: '111111111@lid',
  isFromMe: 0,
  messageDate: 800_000_000,
  messageType: 0,
  partnerName: 'Ana de prueba',
  sessionType: 0,
  stanzaId: 'ABC1',
  text: 'Hola',
}

describe('apple dates', () => {
  it('adds the 2001 epoch offset and round-trips', () => {
    expect(appleSecondsToDate(0).toISOString()).toBe('2001-01-01T00:00:00.000Z')
    const date = new Date('2026-12-01T12:00:00Z')
    expect(appleSecondsToDate(dateToAppleSeconds(date)).getTime()).toBe(
      date.getTime()
    )
  })
})

describe('normalizeWhatsAppPhone', () => {
  it('drops the old 521 prefix and keeps 52', () => {
    expect(normalizeWhatsAppPhone('5217711234567')).toBe('+527711234567')
    expect(normalizeWhatsAppPhone('527711234567')).toBe('+527711234567')
    expect(normalizeWhatsAppPhone('+52 771 123 4567')).toBe('+527711234567')
    expect(normalizeWhatsAppPhone('7711234567')).toBe('+527711234567')
  })

  it('handles JID suffixes, foreign numbers and junk', () => {
    expect(normalizeWhatsAppPhone('5217711234567@s.whatsapp.net')).toBe(
      '+527711234567'
    )
    expect(normalizeWhatsAppPhone('14155550123')).toBe('+14155550123')
    expect(normalizeWhatsAppPhone('123')).toBeNull()
    expect(normalizeWhatsAppPhone(null)).toBeNull()
  })
})

describe('jids', () => {
  it('accepts only private chats', () => {
    expect(isOneToOneJid('1@lid')).toBe(true)
    expect(isOneToOneJid('5217711234567@s.whatsapp.net')).toBe(true)
    expect(isOneToOneJid('120363@g.us')).toBe(false)
    expect(isOneToOneJid('status@broadcast')).toBe(false)
    expect(isOneToOneJid('123@newsletter')).toBe(false)
    expect(isOneToOneJid('123@lid.status')).toBe(false)
    expect(isOneToOneJid(null)).toBe(false)
  })

  it('resolves phones from the LID table or the JID itself', () => {
    const lidPhones = buildLidPhoneMap([
      { identifier: '111111111@lid', phone: '5217711234567' },
      { identifier: '222222222', phone: '+52 771 000 0000' },
      { identifier: null, phone: '5210000000000' },
    ])
    expect(phoneFromJid('111111111@lid', lidPhones)).toBe('+527711234567')
    expect(phoneFromJid('222222222@lid', lidPhones)).toBe('+527710000000')
    expect(phoneFromJid('333@lid', lidPhones)).toBeNull()
    expect(phoneFromJid('527711234567@s.whatsapp.net', lidPhones)).toBe(
      '+527711234567'
    )
  })
})

describe('mapMessageRow', () => {
  it('maps text messages with direction and ISO date', () => {
    expect(mapMessageRow(baseRow)).toEqual({
      body: 'Hola',
      conversationExternalId: '111111111@lid',
      direction: 'in',
      externalId: 'ABC1',
      kind: 'text',
      sentAt: appleSecondsToDate(800_000_000).toISOString(),
    })
    expect(mapMessageRow({ ...baseRow, isFromMe: 1 })?.direction).toBe('out')
  })

  it('keeps captions and links, and marks media without text', () => {
    expect(
      mapMessageRow({ ...baseRow, messageType: 1, text: 'Pie de foto' })?.body
    ).toBe('Pie de foto')
    expect(
      mapMessageRow({ ...baseRow, messageType: 7, text: 'https://x.mx' })
    ).toMatchObject({ kind: 'text' })
    const markers = new Map([
      [1, '[imagen]'],
      [2, '[video]'],
      [3, '[audio]'],
      [5, '[ubicación]'],
      [8, '[documento]'],
      [15, '[sticker]'],
    ])
    for (const [type, marker] of markers) {
      expect(
        mapMessageRow({ ...baseRow, messageType: type, text: null })
      ).toMatchObject({ body: marker, kind: 'media' })
    }
  })

  it('ignores system rows, groups, statuses and rows without ids', () => {
    expect(
      mapMessageRow({ ...baseRow, messageType: 10, text: null })
    ).toBeNull()
    expect(
      mapMessageRow({ ...baseRow, messageType: 0, text: '   ' })
    ).toBeNull()
    expect(mapMessageRow({ ...baseRow, contactJid: '1@g.us' })).toBeNull()
    expect(mapMessageRow({ ...baseRow, sessionType: 1 })).toBeNull()
    expect(mapMessageRow({ ...baseRow, stanzaId: null })).toBeNull()
    expect(mapMessageRow({ ...baseRow, messageDate: null })).toBeNull()
  })

  it('truncates long bodies to 4000 characters', () => {
    expect(
      mapMessageRow({ ...baseRow, text: 'a'.repeat(5000) })?.body.length
    ).toBe(4000)
  })
})

describe('buildPayload and chunkPayload', () => {
  const rows: WaMessageRow[] = [
    { ...baseRow, messageDate: 800_000_100, stanzaId: 'B' },
    { ...baseRow, messageDate: 800_000_000, stanzaId: 'A' },
    {
      ...baseRow,
      contactJid: '5217711234567@s.whatsapp.net',
      partnerName: null,
      stanzaId: 'C',
    },
    { ...baseRow, contactJid: '1@g.us', stanzaId: 'G' },
  ]
  const lidPhones = buildLidPhoneMap([
    { identifier: '111111111@lid', phone: '5217711234567' },
  ])

  it('orders by date, dedupes chats and attaches phones', () => {
    const payload = buildPayload(rows, lidPhones)
    expect(payload.messages.map((m) => m.externalId)).toEqual(['A', 'C', 'B'])
    expect(payload.conversations).toHaveLength(2)
    expect(payload.conversations[0]).toMatchObject({
      contactName: 'Ana de prueba',
      contactPhone: '+527711234567',
    })
    expect(summarizePayload(payload)).toMatchObject({
      chats: 2,
      chatsWithPhone: 2,
      media: 0,
      messages: 3,
      text: 3,
    })
  })

  it('splits by count and keeps each chunk self-contained', () => {
    const payload = buildPayload(rows, lidPhones)
    const chunks = chunkPayload(payload, 2)
    expect(chunks.map((chunk) => chunk.messages.length)).toEqual([2, 1])
    for (const chunk of chunks) {
      const known = new Set(chunk.conversations.map((c) => c.externalId))
      expect(
        chunk.messages.every((m) => known.has(m.conversationExternalId))
      ).toBe(true)
    }
  })

  it('splits by size', () => {
    const payload = buildPayload(rows, lidPhones)
    expect(chunkPayload(payload, 500, 350)).toHaveLength(3)
  })
})
