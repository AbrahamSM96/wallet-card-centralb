import { describe, expect, it } from 'vitest'

import {
  buildExtractionUserMessage,
  estimateTokens,
  EXTRACTION_SYSTEM_PROMPT,
  formatCatalogLine,
  transcriptCharBudget,
} from './prompt'
import { ANALYSIS_MIN_TRANSCRIPT_CHARS, type InboxMessage } from './types'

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

  it('tells the model to register the newest order when none is resolved', () => {
    const text = buildExtractionUserMessage({
      ...base,
      messages: [message('Hola', '2026-12-15T17:00:00Z')],
    })
    expect(text).toContain(
      'Este chat no tiene pedidos registrados ni descartados: registra el pedido más reciente aunque ya se haya entregado.\n\nConversación:'
    )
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
  it('renders id and name only, without the price', () => {
    expect(formatCatalogLine({ id: 'brownies-4', name: 'Caja Brownies' })).toBe(
      'brownies-4 | Caja Brownies'
    )
  })
})

describe('transcriptCharBudget', () => {
  it('leaves the transcript what the fixed parts do not use', () => {
    const fixed =
      estimateTokens(EXTRACTION_SYSTEM_PROMPT) +
      estimateTokens(buildExtractionUserMessage({ ...base, messages: [] }))
    expect(transcriptCharBudget(base, fixed + 1000)).toBe(3000)
  })

  it('shrinks as the catalog grows', () => {
    const catalog = Array.from({ length: 80 }, (_, i) => ({
      id: `producto-${i}`,
      name: `Caja de producto ${i}`,
    }))
    expect(transcriptCharBudget({ ...base, catalog }, 6000)).toBeLessThan(
      transcriptCharBudget(base, 6000)
    )
  })

  it('never goes below the minimum', () => {
    expect(transcriptCharBudget(base, 0)).toBe(ANALYSIS_MIN_TRANSCRIPT_CHARS)
  })
})

describe('EXTRACTION_SYSTEM_PROMPT goals', () => {
  it('registers already delivered orders and handles follow-up chats', () => {
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('AUNQUE ya se haya entregado')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('Pastel personalizado')
    expect(EXTRACTION_SYSTEM_PROMPT).toContain('seguimiento, pero sí es pedido')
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
