import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('whatsapp sync runs integration', () => {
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

  integrationTest('records every run, even without the row', async () => {
    const { db } = await import('./client')
    const { integrationStatus } = await import('./schema')
    const { recordWhatsAppSyncRun } = await import('./whatsapp-sync-runs')
    const { getIntegrationStatus } = await import('./inbox')

    await db
      .delete(integrationStatus)
      .where(eq(integrationStatus.key, 'whatsapp_sync'))

    const first = new Date('2026-12-15T18:00:00.000Z')
    await recordWhatsAppSyncRun(first, { accepted: 4, error: null })
    expect((await getIntegrationStatus()).whatsappSync).toEqual({
      lastError: null,
      lastSyncAt: first,
      lastSyncCount: 4,
    })

    const second = new Date('2026-12-15T22:00:00.000Z')
    await recordWhatsAppSyncRun(second, { accepted: 0, error: 'Sin acceso' })
    expect((await getIntegrationStatus()).whatsappSync).toEqual({
      lastError: 'Sin acceso',
      lastSyncAt: second,
      lastSyncCount: 0,
    })
  })
})
