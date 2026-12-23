import { randomUUID } from 'node:crypto'

import { eq, inArray } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('inbox integration', () => {
  const suffix = randomUUID().slice(0, 8)
  const externalId = `it-${suffix}@lid`
  const orderIds: string[] = []

  afterAll(async () => {
    if (!process.env.DATABASE_URL) return
    const { db } = await import('./client')
    const { conversations, orders } = await import('./schema')
    await db
      .delete(conversations)
      .where(eq(conversations.externalId, externalId))
    if (orderIds.length > 0) {
      await db.delete(orders).where(inArray(orders.id, orderIds))
    }
  })

  integrationTest(
    'ingests idempotently, drafts once per conversation and accepts into an order',
    async () => {
      const { InboxService } = await import('@/domain/inbox/inbox-service')
      const { DrizzleInboxStore, DrizzleInboxUnitOfWork } =
        await import('./repositories/drizzle-inbox-repository')
      const {
        countPendingDrafts,
        getConversation,
        getDraft,
        listConversations,
        listDrafts,
      } = await import('./inbox')
      const { db } = await import('./client')
      const { orders } = await import('./schema')

      const now = new Date()
      const minutesAgo = (minutes: number): Date =>
        new Date(now.getTime() - minutes * 60_000)
      const errors: unknown[] = []
      let summary = 'Una caja.'
      const service = new InboxService({
        catalog: { listActive: () => Promise.resolve([]) },
        extractor: {
          extract: () =>
            Promise.resolve({
              address: null,
              confidence: 0.8,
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
              summary,
            }),
          model: 'fake',
        },
        logger: { error: (_message, error) => errors.push(error) },
        store: new DrizzleInboxStore(),
        unitOfWork: new DrizzleInboxUnitOfWork(),
      })

      const request = {
        analyze: true,
        channel: 'whatsapp' as const,
        conversations: [
          {
            contactName: `Prueba ${suffix}`,
            contactPhone: '+527700000000',
            externalId,
          },
        ],
        messages: [60, 50, 40].map((minutes, index) => ({
          body: `mensaje ${index}`,
          conversationExternalId: externalId,
          direction: index === 1 ? ('out' as const) : ('in' as const),
          externalId: `it-${suffix}-m${index}`,
          kind: 'text' as const,
          sentAt: minutesAgo(minutes),
        })),
      }
      const first = await service.ingest(request)
      expect(first).toMatchObject({ accepted: 3, duplicates: 0 })
      const second = await service.ingest(request)
      expect(second).toMatchObject({ accepted: 0, duplicates: 3 })

      const listed = await listConversations(suffix)
      expect(listed).toHaveLength(1)
      const conversationId = listed[0]?.id ?? ''
      const detail = await getConversation(conversationId)
      expect(detail?.messages.map((m) => m.body)).toEqual([
        'mensaje 0',
        'mensaje 1',
        'mensaje 2',
      ])
      expect(detail?.hasMore).toBe(false)

      const store = new DrizzleInboxStore()
      const lease = new Date(now.getTime() + 300_000)
      expect(
        await store.claimForAnalysis([conversationId], now, lease)
      ).toEqual([conversationId])
      expect(
        await store.claimForAnalysis([conversationId], now, lease)
      ).toEqual([])
      await store.releaseClaims([conversationId])
      await store.recordAnalysisFailure(
        conversationId,
        now,
        'AI_REQUEST_TOO_LARGE'
      )
      expect(
        (await getConversation(conversationId))?.conversation
      ).toMatchObject({
        analysisErrorCode: 'AI_REQUEST_TOO_LARGE',
        analysisFailures: 1,
      })
      await store.requestAnalysis(conversationId, now)
      expect(
        (await getConversation(conversationId))?.conversation
      ).toMatchObject({ analysisErrorCode: null, analysisFailures: 0 })
      await store.recordAnalysisFailure(
        conversationId,
        now,
        'EXTRACTION_FAILED'
      )
      expect(
        await store.requestAnalysisMany(
          [conversationId, crypto.randomUUID()],
          now
        )
      ).toBe(1)
      expect(
        (await getConversation(conversationId))?.conversation
      ).toMatchObject({ analysisErrorCode: null, analysisFailures: 0 })

      // analyzeNow only touches this test's conversation; analyzePending
      // would also draft every real conversation in a shared dev database.
      expect(await service.analyzeNow(conversationId)).toBe('created')
      summary = 'Dos cajas.'
      expect(await service.analyzeNow(conversationId)).toBe('updated')
      expect(errors).toEqual([])

      const pending = (await listDrafts('pending')).filter(
        (draft) => draft.conversation.id === conversationId
      )
      expect(pending).toHaveLength(1)
      expect(pending[0]?.summary).toBe('Dos cajas.')
      expect(pending[0]?.extraction?.items[0]?.name).toBe('Caja')
      expect(await countPendingDrafts()).toBeGreaterThanOrEqual(1)

      const [order] = await db
        .insert(orders)
        .values({
          channel: 'whatsapp',
          contactName: 'Prueba',
          deliveryDate: '2026-12-24',
          fulfillment: 'pickup',
          orderNumber: `IT-${suffix}`,
          status: 'quote',
        })
        .returning({ id: orders.id })
      const orderId = order?.id ?? ''
      orderIds.push(orderId)

      await service.acceptDraft(
        pending[0]?.id ?? '',
        orderId,
        await anAdminId()
      )
      const accepted = await getDraft(pending[0]?.id ?? '')
      expect(accepted).toMatchObject({ orderId, status: 'accepted' })
      const saved = await db.select().from(orders).where(eq(orders.id, orderId))
      expect(saved[0]?.sourceText).toContain('Dos cajas.')

      const resolved = await store.listResolvedDrafts(conversationId, 5)
      expect(resolved).toHaveLength(1)
      expect(resolved[0]).toMatchObject({
        orderNumber: `IT-${suffix}`,
        status: 'accepted',
        summary: 'Dos cajas.',
      })
      // No new messages since the accepted draft: no model call, no new draft.
      expect(await service.analyzeNow(conversationId)).toBe('no_order')
      const stillResolved = (await listDrafts('pending')).filter(
        (draft) => draft.conversation.id === conversationId
      )
      expect(stillResolved).toHaveLength(0)
    }
  )
})

/** Returns the id of any existing admin, or creates none (draft FK is nullable). */
async function anAdminId(): Promise<string> {
  const { db } = await import('./client')
  const { admins } = await import('./schema')
  const rows = await db.select({ id: admins.id }).from(admins).limit(1)
  const id = rows[0]?.id
  if (!id) throw new Error('Run `bun run admin:create` before this test.')
  return id
}
