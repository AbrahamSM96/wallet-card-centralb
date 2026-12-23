import { describe, expect, it } from 'vitest'

import { InboxError, type InboxErrorCode } from './errors'
import { buildSourceText, InboxService } from './inbox-service'
import type { IngestRequest } from './ingest'
import type { ExtractionInput } from './prompt'
import type {
  AnalysisCandidate,
  ConversationTouch,
  ConversationUpsert,
  DraftForAccept,
  InboxIngestRepository,
  InboxStore,
  InboxUnitOfWork,
  NewMessage,
  OrderExtractor,
  PendingDraftUpsert,
} from './repositories'
import type {
  InboxMessage,
  OrderExtraction,
  ResolvedDraftSummary,
} from './types'

const NOW = new Date('2026-12-15T18:00:00Z')
const at = (minutesAgo: number): Date =>
  new Date(NOW.getTime() - minutesAgo * 60_000)

type FakeConversation = {
  analysisClaimedUntil: Date | null
  analysisErrorCode: InboxErrorCode | null
  analysisFailedAt: Date | null
  analysisFailures: number
  analysisRequestedAt: Date | null
  analyzedThroughAt: Date | null
  contactName: string | null
  customerId: string | null
  id: string
  lastInboundAt: Date | null
  lastMessageAt: Date | null
}

type FakeDraft = PendingDraftUpsert & {
  id: string
  orderId: string | null
  status: 'accepted' | 'dismissed' | 'pending'
}

class FakeWorld implements InboxIngestRepository, InboxStore, InboxUnitOfWork {
  conversations = new Map<string, FakeConversation>()
  customersByKey = new Map<string, string>()
  drafts: FakeDraft[] = []
  messages: Array<NewMessage & { channel: string }> = []
  orderSourceTexts = new Map<string, string>()
  purgedBefore: Date | null = null
  sync: { at: Date; count: number } | null = null

  findCustomerIdByPhone(phone: string): Promise<string | null> {
    return Promise.resolve(this.customersByKey.get(phone) ?? null)
  }

  insertMessages(channel: string, rows: NewMessage[]): Promise<number> {
    let inserted = 0
    for (const row of rows) {
      const exists = this.messages.some(
        (m) => m.channel === channel && m.externalId === row.externalId
      )
      if (!exists) {
        this.messages.push({ ...row, channel })
        inserted += 1
      }
    }
    return Promise.resolve(inserted)
  }

  purgeMessagesBefore(cutoff: Date): Promise<number> {
    this.purgedBefore = cutoff
    return Promise.resolve(0)
  }

  recordSync(
    _key: string,
    status: { at: Date; count: number; error: string | null }
  ): Promise<void> {
    this.sync = status
    return Promise.resolve()
  }

  touchConversations(touches: ConversationTouch[]): Promise<void> {
    for (const touch of touches) {
      const conversation = [...this.conversations.values()].find(
        (c) => c.id === touch.conversationId
      )
      if (!conversation) continue
      if (
        !conversation.lastMessageAt ||
        touch.lastMessageAt > conversation.lastMessageAt
      ) {
        conversation.lastMessageAt = touch.lastMessageAt
      }
      if (
        touch.lastInboundAt &&
        (!conversation.lastInboundAt ||
          touch.lastInboundAt > conversation.lastInboundAt)
      ) {
        conversation.lastInboundAt = touch.lastInboundAt
      }
    }
    return Promise.resolve()
  }

  upsertConversations(
    _channel: string,
    rows: ConversationUpsert[]
  ): Promise<Map<string, string>> {
    const ids = new Map<string, string>()
    for (const row of rows) {
      const existing = this.conversations.get(row.externalId)
      const conversation = existing ?? {
        analysisClaimedUntil: null,
        analysisErrorCode: null,
        analysisFailedAt: null,
        analysisFailures: 0,
        analysisRequestedAt: null,
        analyzedThroughAt: null,
        contactName: null,
        customerId: null,
        id: `conv-${this.conversations.size + 1}`,
        lastInboundAt: null,
        lastMessageAt: null,
      }
      conversation.contactName = row.contactName ?? conversation.contactName
      conversation.customerId = row.customerId ?? conversation.customerId
      this.conversations.set(row.externalId, conversation)
      ids.set(row.externalId, conversation.id)
    }
    return Promise.resolve(ids)
  }

  runInTransaction<T>(
    work: (repository: InboxIngestRepository) => Promise<T>
  ): Promise<T> {
    return work(this)
  }

  byId(id: string): FakeConversation {
    const found = [...this.conversations.values()].find((c) => c.id === id)
    if (!found) throw new Error('missing conversation')
    return found
  }

  acceptDraft(input: {
    draftId: string
    orderId: string
    sourceText: string
  }): Promise<boolean> {
    const draft = this.drafts.find((d) => d.id === input.draftId)
    if (!draft || draft.status !== 'pending') return Promise.resolve(false)
    draft.status = 'accepted'
    draft.orderId = input.orderId
    this.orderSourceTexts.set(input.orderId, input.sourceText)
    return Promise.resolve(true)
  }

  claimForAnalysis(
    ids: string[],
    now: Date,
    leaseUntil: Date
  ): Promise<string[]> {
    const claimed: string[] = []
    for (const id of ids) {
      const conversation = this.byId(id)
      const free =
        !conversation.analysisClaimedUntil ||
        conversation.analysisClaimedUntil < now
      if (free) {
        conversation.analysisClaimedUntil = leaseUntil
        claimed.push(id)
      }
    }
    return Promise.resolve(claimed)
  }

  releaseClaims(ids: string[]): Promise<void> {
    for (const id of ids) this.byId(id).analysisClaimedUntil = null
    return Promise.resolve()
  }

  recordAnalysisFailure(
    conversationId: string,
    now: Date,
    code: InboxErrorCode
  ): Promise<void> {
    const conversation = this.byId(conversationId)
    conversation.analysisClaimedUntil = null
    conversation.analysisErrorCode = code
    conversation.analysisFailedAt = now
    conversation.analysisFailures += 1
    conversation.analysisRequestedAt = null
    return Promise.resolve()
  }

  completeAnalysis(conversationId: string, through: Date): Promise<void> {
    const conversation = this.byId(conversationId)
    conversation.analysisClaimedUntil = null
    conversation.analysisErrorCode = null
    conversation.analysisFailures = 0
    conversation.analysisFailedAt = null
    conversation.analysisRequestedAt = null
    conversation.analyzedThroughAt = through
    return Promise.resolve()
  }

  dismissDraft(draftId: string): Promise<boolean> {
    const draft = this.drafts.find((d) => d.id === draftId)
    if (!draft || draft.status !== 'pending') return Promise.resolve(false)
    draft.status = 'dismissed'
    return Promise.resolve(true)
  }

  findDraftForAccept(draftId: string): Promise<DraftForAccept | null> {
    const draft = this.drafts.find((d) => d.id === draftId)
    return Promise.resolve(
      draft
        ? {
            contactName: 'Ana',
            id: draft.id,
            messagesFrom: draft.messagesFrom,
            messagesThrough: draft.messagesThrough,
            status: draft.status,
            summary: draft.summary,
          }
        : null
    )
  }

  findPendingExtraction(
    conversationId: string
  ): Promise<OrderExtraction | null> {
    return Promise.resolve(
      this.drafts.find(
        (d) => d.conversationId === conversationId && d.status === 'pending'
      )?.extraction ?? null
    )
  }

  listAnalysisCandidates(): Promise<AnalysisCandidate[]> {
    return Promise.resolve(
      [...this.conversations.values()].map((c) => ({
        analysisFailedAt: c.analysisFailedAt,
        analysisFailures: c.analysisFailures,
        analysisRequestedAt: c.analysisRequestedAt,
        analyzedThroughAt: c.analyzedThroughAt,
        id: c.id,
        lastMessageAt: c.lastMessageAt,
      }))
    )
  }

  listRecentMessages(
    conversationId: string,
    limit: number
  ): Promise<InboxMessage[]> {
    return Promise.resolve(
      this.messages
        .filter((m) => m.conversationId === conversationId)
        .toSorted((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
        .slice(-limit)
    )
  }

  listResolvedDrafts(
    conversationId: string,
    limit: number
  ): Promise<ResolvedDraftSummary[]> {
    return Promise.resolve(
      this.drafts
        .flatMap((d) =>
          d.conversationId === conversationId && d.status !== 'pending'
            ? [
                {
                  messagesThrough: d.messagesThrough,
                  orderNumber: d.orderId ? `P-${d.orderId}` : null,
                  status: d.status,
                  summary: d.summary,
                },
              ]
            : []
        )
        .toSorted(
          (a, b) => b.messagesThrough.getTime() - a.messagesThrough.getTime()
        )
        .slice(0, limit)
    )
  }

  requestAnalysis(conversationId: string, now: Date): Promise<boolean> {
    const found = [...this.conversations.values()].find(
      (c) => c.id === conversationId
    )
    if (!found) return Promise.resolve(false)
    found.analysisRequestedAt = now
    found.analysisErrorCode = null
    found.analysisFailures = 0
    found.analysisFailedAt = null
    return Promise.resolve(true)
  }

  requestAnalysisMany(ids: string[], now: Date): Promise<number> {
    let flagged = 0
    for (const found of this.conversations.values()) {
      if (!ids.includes(found.id)) continue
      found.analysisRequestedAt = now
      found.analysisErrorCode = null
      found.analysisFailures = 0
      found.analysisFailedAt = null
      flagged += 1
    }
    return Promise.resolve(flagged)
  }

  upsertPendingDraft(draft: PendingDraftUpsert): Promise<void> {
    const existing = this.drafts.find(
      (d) => d.conversationId === draft.conversationId && d.status === 'pending'
    )
    if (existing) {
      Object.assign(existing, draft, {
        messagesFrom:
          existing.messagesFrom < draft.messagesFrom
            ? existing.messagesFrom
            : draft.messagesFrom,
      })
    } else {
      this.drafts.push({
        ...draft,
        id: `draft-${this.drafts.length + 1}`,
        orderId: null,
        status: 'pending',
      })
    }
    return Promise.resolve()
  }
}

const orderExtraction = (
  overrides: Partial<OrderExtraction> = {}
): OrderExtraction => ({
  address: null,
  confidence: 0.9,
  contactName: null,
  deliveryDate: null,
  deliveryTime: null,
  depositMethod: null,
  depositPesos: null,
  fulfillment: null,
  isOrder: true,
  items: [
    {
      attributes: null,
      name: 'Caja',
      productId: null,
      quantity: 1,
      unitPricePesos: 100,
    },
  ],
  notes: null,
  shippingPesos: null,
  summary: 'Una caja.',
  ...overrides,
})

class FakeExtractor implements OrderExtractor {
  readonly model = 'fake-model'
  calls: ExtractionInput[] = []
  failWith: Error | null = null
  result: OrderExtraction = orderExtraction()

  extract(input: ExtractionInput): Promise<OrderExtraction> {
    this.calls.push(input)
    return this.failWith
      ? Promise.reject(this.failWith)
      : Promise.resolve(this.result)
  }
}

function setup(withAi = true): {
  errors: unknown[]
  extractor: FakeExtractor
  service: InboxService
  world: FakeWorld
} {
  const world = new FakeWorld()
  const extractor = new FakeExtractor()
  const errors: unknown[] = []
  const service = new InboxService({
    catalog: {
      listActive: () => Promise.resolve([{ id: 'caja', name: 'Caja' }]),
    },
    extractor: withAi ? extractor : null,
    logger: { error: (_message, error) => errors.push(error) },
    now: () => NOW,
    store: world,
    unitOfWork: world,
  })
  return { errors, extractor, service, world }
}

const batch = (overrides: Partial<IngestRequest> = {}): IngestRequest => ({
  analyze: true,
  channel: 'whatsapp',
  conversations: [
    { contactName: 'Ana', contactPhone: '+527711234567', externalId: 'c1@lid' },
  ],
  messages: [
    {
      body: 'Hola, quiero una caja',
      conversationExternalId: 'c1@lid',
      direction: 'in',
      externalId: 'm1',
      kind: 'text',
      sentAt: at(60),
    },
    {
      body: 'Son $100',
      conversationExternalId: 'c1@lid',
      direction: 'out',
      externalId: 'm2',
      kind: 'text',
      sentAt: at(40),
    },
  ],
  ...overrides,
})

describe('InboxService.ingest', () => {
  it('stores a batch and reports the cursor', async () => {
    const { service, world } = setup()
    const result = await service.ingest(batch())
    expect(result).toEqual({
      accepted: 2,
      duplicates: 0,
      latestSentAt: at(40).toISOString(),
    })
    const conversation = [...world.conversations.values()][0]
    expect(conversation?.lastMessageAt).toEqual(at(40))
    expect(conversation?.lastInboundAt).toEqual(at(60))
    expect(world.sync).toEqual({ at: NOW, count: 2, error: null })
  })

  it('is idempotent when the same batch is sent twice', async () => {
    const { service, world } = setup()
    await service.ingest(batch())
    const again = await service.ingest(batch())
    expect(again).toMatchObject({ accepted: 0, duplicates: 2 })
    expect(world.messages).toHaveLength(2)
    expect(world.conversations.size).toBe(1)
  })

  it('links the customer by the last ten phone digits and purges at 180 days', async () => {
    const { service, world } = setup()
    world.customersByKey.set('7711234567', 'customer-1')
    await service.ingest(batch())
    expect([...world.conversations.values()][0]?.customerId).toBe('customer-1')
    expect(world.purgedBefore).toEqual(
      new Date(NOW.getTime() - 180 * 86_400_000)
    )
  })

  it('returns a null cursor for an empty batch', async () => {
    const { service } = setup()
    expect(
      await service.ingest(batch({ conversations: [], messages: [] }))
    ).toEqual({
      accepted: 0,
      duplicates: 0,
      latestSentAt: null,
    })
  })
})

describe('InboxService.analyzePending', () => {
  it('skips quietly without an extractor', async () => {
    const { service } = setup(false)
    await service.ingest(batch())
    expect(await service.analyzePending()).toMatchObject({
      analyzed: 0,
      skipped: true,
    })
  })

  it('does not analyze a chat that is still active, then creates a draft once calm', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(
      batch({
        messages: [
          {
            body: 'Quiero una caja',
            conversationExternalId: 'c1@lid',
            direction: 'in',
            externalId: 'm1',
            kind: 'text',
            sentAt: at(5),
          },
        ],
      })
    )
    expect(await service.analyzePending()).toMatchObject({ analyzed: 0 })
    expect(extractor.calls).toHaveLength(0)

    const {
      extractor: laterExtractor,
      service: later,
      world: laterWorld,
    } = setup()
    await later.ingest(batch())
    const summary = await later.analyzePending()
    expect(summary).toMatchObject({ analyzed: 1, drafted: 1 })
    expect(laterWorld.drafts).toHaveLength(1)
    expect(laterWorld.drafts[0]).toMatchObject({
      model: 'fake-model',
      status: 'pending',
    })
    expect(laterExtractor.calls[0]?.messages).toHaveLength(2)
    expect(
      [...laterWorld.conversations.values()][0]?.analyzedThroughAt
    ).toEqual(at(40))
    expect(world.drafts).toHaveLength(0)
  })

  it('updates the single pending draft instead of creating another', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    await service.analyzePending()
    await service.ingest(
      batch({
        messages: [
          {
            body: 'Que sean dos',
            conversationExternalId: 'c1@lid',
            direction: 'in',
            externalId: 'm3',
            kind: 'text',
            sentAt: at(20),
          },
        ],
      })
    )
    extractor.result = orderExtraction({ summary: 'Dos cajas.' })
    await service.analyzePending()
    expect(world.drafts).toHaveLength(1)
    expect(world.drafts[0]?.summary).toBe('Dos cajas.')
    expect(extractor.calls[1]?.pendingDraft?.summary).toBe('Una caja.')
  })

  it('creates a new draft after the previous one was accepted or dismissed', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    await service.analyzePending()
    await service.dismissDraft('draft-1', 'admin-1')
    await service.ingest(
      batch({
        messages: [
          {
            body: 'Otro pedido',
            conversationExternalId: 'c1@lid',
            direction: 'in',
            externalId: 'm4',
            kind: 'text',
            sentAt: at(20),
          },
        ],
      })
    )
    await service.analyzePending()
    expect(world.drafts.map((d) => d.status)).toEqual(['dismissed', 'pending'])
    expect(extractor.calls[1]?.pendingDraft).toBeNull()
  })

  it('only advances the watermark for non-orders and low confidence', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    extractor.result = orderExtraction({ confidence: 0.49 })
    expect(await service.analyzePending()).toMatchObject({
      analyzed: 1,
      drafted: 0,
    })
    expect(world.drafts).toHaveLength(0)
    expect([...world.conversations.values()][0]?.analyzedThroughAt).toEqual(
      at(40)
    )
    expect(await service.analyzePending()).toMatchObject({ analyzed: 0 })
  })

  it('logs AI failures and leaves the watermark untouched', async () => {
    const { errors, extractor, service, world } = setup()
    await service.ingest(batch())
    extractor.failWith = new InboxError('EXTRACTION_FAILED', 'boom')
    expect(await service.analyzePending()).toMatchObject({
      analyzed: 0,
      failed: 1,
    })
    expect(errors).toHaveLength(1)
    expect([...world.conversations.values()][0]?.analyzedThroughAt).toBeNull()
  })

  it('analyzes at most the given limit per run', async () => {
    const { service } = setup()
    const conversations = ['a', 'b', 'c', 'd'].map((id) => ({
      contactName: null,
      contactPhone: null,
      externalId: `${id}@lid`,
    }))
    await service.ingest(
      batch({
        conversations,
        messages: conversations.map((c, i) => ({
          body: 'hola',
          conversationExternalId: c.externalId,
          direction: 'in' as const,
          externalId: `x${i}`,
          kind: 'text' as const,
          sentAt: at(60 + i),
        })),
      })
    )
    expect(await service.analyzePending(3)).toMatchObject({ analyzed: 3 })
    expect(await service.analyzePending(3)).toMatchObject({ analyzed: 1 })
  })

  it('analyzes each conversation once when two runs overlap', async () => {
    const { extractor, service } = setup()
    await service.ingest(batch())
    const [first, second] = await Promise.all([
      service.analyzePending(),
      service.analyzePending(),
    ])
    expect(first.analyzed + second.analyzed).toBe(1)
    expect(extractor.calls).toHaveLength(1)
  })

  it('still fills the slots when another run holds some leases', async () => {
    const { service, world } = setup()
    const conversations = ['a', 'b', 'c', 'd'].map((id) => ({
      contactName: null,
      contactPhone: null,
      externalId: `${id}@lid`,
    }))
    await service.ingest(
      batch({
        conversations,
        messages: conversations.map((c, i) => ({
          body: 'hola',
          conversationExternalId: c.externalId,
          direction: 'in' as const,
          externalId: `y${i}`,
          kind: 'text' as const,
          sentAt: at(60 + i),
        })),
      })
    )
    world.byId('conv-1').analysisClaimedUntil = new Date(NOW.getTime() + 60_000)
    expect(await service.analyzePending(3)).toMatchObject({ analyzed: 3 })
    expect(world.byId('conv-1').analyzedThroughAt).toBeNull()
    expect(world.byId('conv-4').analysisClaimedUntil).toBeNull()
  })

  it('counts failures, backs off and resets them on request', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    extractor.failWith = new InboxError('EXTRACTION_FAILED', 'boom')
    await service.analyzePending()
    const conversation = world.byId('conv-1')
    expect(conversation.analysisFailures).toBe(1)
    expect(conversation.analysisClaimedUntil).toBeNull()
    expect(await service.analyzePending()).toMatchObject({
      analyzed: 0,
      failed: 0,
    })
    await service.requestAnalysis('conv-1')
    expect(conversation.analysisFailures).toBe(0)
    extractor.failWith = null
    expect(await service.analyzePending()).toMatchObject({ analyzed: 1 })
    expect(conversation.analysisFailures).toBe(0)
  })

  it('stops at the first rate limit without counting a failure', async () => {
    const { extractor, service, world } = setup()
    const conversations = ['a', 'b'].map((id) => ({
      contactName: null,
      contactPhone: null,
      externalId: `${id}@lid`,
    }))
    await service.ingest(
      batch({
        conversations,
        messages: conversations.map((c, i) => ({
          body: 'hola',
          conversationExternalId: c.externalId,
          direction: 'in' as const,
          externalId: `r${i}`,
          kind: 'text' as const,
          sentAt: at(60 + i),
        })),
      })
    )
    await service.requestAnalysis('conv-1')
    extractor.failWith = new InboxError('AI_RATE_LIMITED', 'slow down', 30)
    expect(await service.analyzePending()).toMatchObject({
      analyzed: 0,
      failed: 0,
      rateLimited: true,
    })
    expect(extractor.calls).toHaveLength(1)
    for (const id of ['conv-1', 'conv-2']) {
      expect(world.byId(id)).toMatchObject({
        analysisClaimedUntil: null,
        analysisFailedAt: null,
        analysisFailures: 0,
      })
    }
    expect(world.byId('conv-1').analysisRequestedAt).not.toBeNull()
  })

  it('analyzes a requested conversation even if it is still active', async () => {
    const { service } = setup()
    await service.ingest(
      batch({
        messages: [
          {
            body: 'Quiero una caja',
            conversationExternalId: 'c1@lid',
            direction: 'in',
            externalId: 'm1',
            kind: 'text',
            sentAt: at(1),
          },
        ],
      })
    )
    await service.requestAnalysis('conv-1')
    expect(await service.analyzePending()).toMatchObject({
      analyzed: 1,
      drafted: 1,
    })
  })
})

describe('InboxService.queuePendingAnalysis', () => {
  const activeChat = (sentAt: Date): Parameters<typeof batch>[0] => ({
    messages: [
      {
        body: 'Quiero una caja',
        conversationExternalId: 'c1@lid',
        direction: 'in',
        externalId: 'm1',
        kind: 'text',
        sentAt,
      },
    ],
  })

  it('queues chats with unseen messages even if they are still active', async () => {
    const { service, world } = setup()
    await service.ingest(batch(activeChat(at(2))))
    expect(await service.countPendingAnalysis()).toEqual({
      pending: 1,
      queued: 0,
    })
    expect(await service.queuePendingAnalysis()).toBe(1)
    expect(world.byId('conv-1').analysisRequestedAt).toEqual(NOW)
    expect(await service.countPendingAnalysis()).toEqual({
      pending: 0,
      queued: 1,
    })
    expect(await service.analyzePending()).toMatchObject({ analyzed: 1 })
    expect(await service.countPendingAnalysis()).toEqual({
      pending: 0,
      queued: 0,
    })
  })

  it('leaves out analyzed and too old chats', async () => {
    const { service } = setup()
    await service.ingest(batch(activeChat(at(15 * 24 * 60))))
    expect(await service.queuePendingAnalysis()).toBe(0)
  })

  it('drops a failed chat from the queue so the backoff applies', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    await service.queuePendingAnalysis()
    extractor.failWith = new Error('network down')
    expect(await service.analyzePending()).toMatchObject({ failed: 1 })
    expect(world.byId('conv-1').analysisRequestedAt).toBeNull()
    expect(await service.analyzePending()).toMatchObject({ failed: 0 })
    expect(extractor.calls).toHaveLength(1)
  })

  it('needs a configured AI', async () => {
    const { service } = setup(false)
    await expect(service.queuePendingAnalysis()).rejects.toMatchObject({
      code: 'AI_NOT_CONFIGURED',
    })
  })
})

describe('InboxService.analyzeNow', () => {
  it('analyzes right away and reports created, updated or no order', async () => {
    const { extractor, service } = setup()
    await service.ingest(batch())
    expect(await service.analyzeNow('conv-1')).toBe('created')
    expect(await service.analyzeNow('conv-1')).toBe('updated')
    extractor.result = orderExtraction({ isOrder: false })
    expect(await service.analyzeNow('conv-1')).toBe('no_order')
    expect(extractor.calls).toHaveLength(3)
  })

  it('refuses while another run holds the conversation', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    world.byId('conv-1').analysisClaimedUntil = new Date(NOW.getTime() + 60_000)
    await expect(service.analyzeNow('conv-1')).rejects.toMatchObject({
      code: 'ANALYSIS_IN_PROGRESS',
    })
    expect(extractor.calls).toHaveLength(0)
  })

  it('records the failure, releases the claim and reports it', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    extractor.failWith = new Error('network down')
    await expect(service.analyzeNow('conv-1')).rejects.toMatchObject({
      code: 'EXTRACTION_FAILED',
    })
    expect(world.byId('conv-1')).toMatchObject({
      analysisClaimedUntil: null,
      analysisErrorCode: 'EXTRACTION_FAILED',
      analysisFailures: 1,
    })
  })

  it('stores and rethrows a too-large request as its own cause', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    extractor.failWith = new InboxError('AI_REQUEST_TOO_LARGE', 'too big')
    await expect(service.analyzeNow('conv-1')).rejects.toMatchObject({
      code: 'AI_REQUEST_TOO_LARGE',
    })
    expect(world.byId('conv-1')).toMatchObject({
      analysisErrorCode: 'AI_REQUEST_TOO_LARGE',
      analysisFailures: 1,
    })
    await service.requestAnalysis('conv-1')
    expect(world.byId('conv-1').analysisErrorCode).toBeNull()
  })

  it('releases the claim on a rate limit without recording a failure', async () => {
    const { extractor, service, world } = setup()
    await service.ingest(batch())
    extractor.failWith = new InboxError('AI_RATE_LIMITED', 'slow down', 10)
    await expect(service.analyzeNow('conv-1')).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
    })
    expect(world.byId('conv-1')).toMatchObject({
      analysisClaimedUntil: null,
      analysisFailedAt: null,
      analysisFailures: 0,
    })
    expect(world.byId('conv-1').analysisRequestedAt).not.toBeNull()
  })

  it('needs a configured AI and an existing conversation', async () => {
    await expect(
      setup(false).service.analyzeNow('conv-1')
    ).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' })
    await expect(setup().service.analyzeNow('missing')).rejects.toMatchObject({
      code: 'CONVERSATION_NOT_FOUND',
    })
  })
})

describe('InboxService re-analysis after a resolved draft', () => {
  const newMessage = {
    body: 'Quiero otra caja distinta',
    conversationExternalId: 'c1@lid',
    direction: 'in' as const,
    externalId: 'm9',
    kind: 'text' as const,
    sentAt: at(10),
  }

  it.each(['accept', 'dismiss'] as const)(
    'does not call the model without new messages after a draft was %sed',
    async (resolution) => {
      const { extractor, service, world } = setup()
      await service.ingest(batch())
      expect(await service.analyzeNow('conv-1')).toBe('created')
      if (resolution === 'accept') {
        await service.acceptDraft('draft-1', 'order-1', 'admin-1')
      } else {
        await service.dismissDraft('draft-1', 'admin-1')
      }
      expect(await service.analyzeNow('conv-1')).toBe('no_order')
      expect(extractor.calls).toHaveLength(1)
      expect(world.drafts).toHaveLength(1)
      expect(world.byId('conv-1').analyzedThroughAt).toEqual(at(40))
    }
  )

  it.each(['accept', 'dismiss'] as const)(
    'sends only fresh messages plus context after a draft was %sed',
    async (resolution) => {
      const { extractor, service, world } = setup()
      await service.ingest(batch())
      await service.analyzeNow('conv-1')
      if (resolution === 'accept') {
        await service.acceptDraft('draft-1', 'order-1', 'admin-1')
      } else {
        await service.dismissDraft('draft-1', 'admin-1')
      }
      await service.ingest(batch({ messages: [newMessage] }))
      expect(await service.analyzeNow('conv-1')).toBe('created')

      const input = extractor.calls[1]
      expect(input?.messages.map((m) => m.body)).toEqual([
        'Quiero otra caja distinta',
      ])
      expect(input?.previousMessages?.map((m) => m.body)).toEqual([
        'Hola, quiero una caja',
        'Son $100',
      ])
      expect(input?.resolvedDrafts).toEqual([
        {
          messagesThrough: at(40),
          orderNumber: resolution === 'accept' ? 'P-order-1' : null,
          status: resolution === 'accept' ? 'accepted' : 'dismissed',
          summary: 'Una caja.',
        },
      ])
      expect(world.drafts[1]).toMatchObject({
        messagesFrom: at(10),
        status: 'pending',
      })
    }
  )
})

describe('InboxService draft resolution', () => {
  it('rejects requests for unknown conversations', async () => {
    const { service } = setup()
    await expect(service.requestAnalysis('nope')).rejects.toMatchObject({
      code: 'CONVERSATION_NOT_FOUND',
    })
  })

  it('accepts a pending draft once and copies the source text', async () => {
    const { service, world } = setup()
    await service.ingest(batch())
    await service.analyzePending()
    await service.acceptDraft('draft-1', 'order-1', 'admin-1')
    expect(world.drafts[0]).toMatchObject({
      orderId: 'order-1',
      status: 'accepted',
    })
    expect(world.orderSourceTexts.get('order-1')).toContain('Una caja.')
    await expect(
      service.acceptDraft('draft-1', 'order-2', 'admin-1')
    ).rejects.toMatchObject({ code: 'DRAFT_NOT_PENDING' })
    await expect(
      service.acceptDraft('missing', 'order-3', 'admin-1')
    ).rejects.toMatchObject({ code: 'DRAFT_NOT_FOUND' })
  })

  it('cannot dismiss a resolved draft', async () => {
    const { service } = setup()
    await service.ingest(batch())
    await service.analyzePending()
    await service.dismissDraft('draft-1', 'admin-1')
    await expect(
      service.dismissDraft('draft-1', 'admin-1')
    ).rejects.toMatchObject({ code: 'DRAFT_NOT_PENDING' })
    await expect(
      service.dismissDraft('missing', 'admin-1')
    ).rejects.toMatchObject({ code: 'DRAFT_NOT_FOUND' })
  })
})

describe('buildSourceText', () => {
  it('includes the contact, the summary and the Mexico City range', () => {
    const text = buildSourceText({
      contactName: 'Ana',
      messagesFrom: new Date('2026-12-14T21:00:00Z'),
      messagesThrough: new Date('2026-12-14T22:30:00Z'),
      summary: 'Una caja.',
    })
    expect(text).toContain('con Ana')
    expect(text).toContain('2026-12-14 15:00 a 2026-12-14 16:30')
    expect(text).toContain('Una caja.')
  })
})
