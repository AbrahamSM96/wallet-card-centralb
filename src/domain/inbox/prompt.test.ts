import { describe, expect, it } from 'vitest'

import {
  buildExtractionUserMessage,
  EXTRACTION_SYSTEM_PROMPT,
  formatCatalogLine,
} from './prompt'
import type { InboxMessage } from './types'

const message = (body: string, sentAt: string): InboxMessage => ({
  body,
  direction: 'in',
  kind: 'text',
  sentAt: new Date(sentAt),
})

const base = {
  catalog: [],
  now: new Date('2026-12-15T18:00:00Z'),
  pendingDraft: null,
}

describe('buildExtractionUserMessage', () => {
  it('keeps the single conversation block without resolved drafts', () => {
    const text = buildExtractionUserMessage({
      ...base,
      messages: [message('Hola', '2026-12-15T17:00:00Z')],
    })
    expect(text).toContain('Conversación:')
    expect(text).not.toContain('Mensajes nuevos:')
    expect(text).not.toContain('NO los repitas')
  })

  it('renders resolved drafts, previous and new messages', () => {
    const text = buildExtractionUserMessage({
      ...base,
      messages: [message('Otro pedido', '2026-12-15T17:30:00Z')],
      previousMessages: [message('Gracias', '2026-12-15T17:00:00Z')],
      resolvedDrafts: [
        {
          messagesThrough: new Date('2026-12-15T16:00:00Z'),
          orderNumber: 'P-000012',
          status: 'accepted',
          summary: 'Dos cajas.',
        },
        {
          messagesThrough: new Date('2026-12-14T16:00:00Z'),
          orderNumber: null,
          status: 'dismissed',
          summary: 'Un pastel.',
        },
      ],
    })
    expect(text).toContain(
      'Pedidos ya registrados o descartados en este chat (NO los repitas):\n- P-000012 (registrado): Dos cajas.\n- (descartado): Un pastel.'
    )
    expect(text).toContain(
      'Mensajes anteriores (ya procesados, solo contexto):\n[2026-12-15 11:00] Cliente: Gracias'
    )
    expect(text).toContain(
      'Mensajes nuevos:\n[2026-12-15 11:30] Cliente: Otro pedido'
    )
    expect(text).not.toContain('Conversación:')
  })

  it('tells the model only new messages can create an order', () => {
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('Solo los mensajes NUEVOS')
  })
})

describe('formatCatalogLine', () => {
  it('drops decimals for whole pesos and keeps them otherwise', () => {
    expect(
      formatCatalogLine({ id: 'a', name: 'Caja', priceCents: 18_000 })
    ).toBe('a | Caja | $180')
    expect(formatCatalogLine({ id: 'b', name: 'Mini', priceCents: 4550 })).toBe(
      'b | Mini | $45.50'
    )
  })
})

describe('EXTRACTION_SYSTEM_PROMPT goals', () => {
  it('registers already delivered orders and handles follow-up chats', () => {
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('AUNQUE ya se haya entregado')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('Pastel personalizado')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('Ejemplo 4')
  })
})

describe('EXTRACTION_SYSTEM_PROMPT contactName', () => {
  it('keeps the receiver out of contactName and in notes', () => {
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('el nombre del CLIENTE')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('SOLO en "notes"')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('"contactName" es null')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain(
      'Recibe: Rosa Díaz (555 000 1234)'
    )
  })
})
