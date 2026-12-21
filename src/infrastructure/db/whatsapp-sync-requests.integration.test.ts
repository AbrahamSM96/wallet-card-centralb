import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('whatsapp sync requests integration', () => {
  // The status row is a singleton shared with local dev: restore it after.
  let saved: Record<string, unknown> | undefined

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) return
    const { db } = await import('./client')
    const { integrationStatus } = await import('./schema')
    const rows = await db
      .select()
      .from(integrationStatus)
      .where(eq(integrationStatus.key, 'whatsapp_sync'))
    saved = rows[0]
  })

  afterAll(async () => {
    if (!process.env.DATABASE_URL) return
    const { db } = await import('./client')
    const { integrationStatus } = await import('./schema')
    await db
      .delete(integrationStatus)
      .where(eq(integrationStatus.key, 'whatsapp_sync'))
    if (saved) {
      await db
        .insert(integrationStatus)
        .values(saved as typeof integrationStatus.$inferInsert)
    }
  })

  integrationTest('requests, claims once and finishes a sync', async () => {
    const { claimWhatsAppSync, finishWhatsAppSync, requestWhatsAppSync } =
      await import('./whatsapp-sync-requests')
    const { getIntegrationStatus } = await import('./inbox')

    const requestedAt = new Date('2026-12-15T18:00:00.000Z')
    await requestWhatsAppSync(requestedAt)
    let status = (await getIntegrationStatus()).whatsappSync
    expect(status?.requestedAt).toEqual(requestedAt)
    expect(status?.startedAt).toBeNull()

    const startedAt = new Date('2026-12-15T18:01:00.000Z')
    expect(await claimWhatsAppSync(startedAt)).toBe(true)
    expect(await claimWhatsAppSync(startedAt)).toBe(false)
    status = (await getIntegrationStatus()).whatsappSync
    expect(status?.requestedAt).toBeNull()
    expect(status?.startedAt).toEqual(startedAt)

    const finishedAt = new Date('2026-12-15T18:02:00.000Z')
    await finishWhatsAppSync(finishedAt, { accepted: 4, error: null })
    status = (await getIntegrationStatus()).whatsappSync
    expect(status).toMatchObject({
      lastError: null,
      lastSyncAt: finishedAt,
      lastSyncCount: 4,
      requestedAt: null,
      startedAt: null,
    })
  })
})
