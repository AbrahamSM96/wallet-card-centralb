import { randomUUID } from 'node:crypto'

import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it, vi } from 'vitest'

vi.mock('@/infrastructure/auth/require-admin', () => ({
  requireAdmin: vi.fn().mockResolvedValue({ id: 'integration-admin' }),
}))

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('findCardByPublicCodeAction integration', () => {
  integrationTest(
    'resolves active, flagged, voided, and missing cards from Postgres',
    async () => {
      const { findCardByPublicCodeAction } = await import('./actions')
      const { db } = await import('@/infrastructure/db/client')
      const { cards, customers } = await import('@/infrastructure/db/schema')
      const customerIds: string[] = []
      const cardIds: string[] = []
      const statuses = ['active', 'flagged', 'voided'] as const

      try {
        for (const status of statuses) {
          const suffix = randomUUID()
          const customer = (
            await db
              .insert(customers)
              .values({
                birthday: '1990-01-01',
                email: `${suffix}@scanner-action.integration.test`,
                name: `Scanner action ${status}`,
                phone: `+5277${randomDigits(8)}`,
                privacyAcceptedAt: null,
              })
              .returning({ id: customers.id })
          )[0]
          const publicCode = scannerCode()
          const card = (
            await db
              .insert(cards)
              .values({ customerId: customer.id, publicCode, status })
              .returning({ id: cards.id })
          )[0]
          customerIds.push(customer.id)
          cardIds.push(card.id)

          const result = await findCardByPublicCodeAction(publicCode)
          expect(result).toMatchObject({
            customerId: customer.id,
            status: status === 'voided' ? 'voided' : 'found',
          })
        }
        await expect(findCardByPublicCodeAction('CB-ZZZZ')).resolves.toEqual({
          message: 'No encontramos esa tarjeta.',
          status: 'not_found',
        })
      } finally {
        for (const cardId of cardIds) {
          await db.delete(cards).where(eq(cards.id, cardId))
        }
        for (const customerId of customerIds) {
          await db.delete(customers).where(eq(customers.id, customerId))
        }
      }
    }
  )
})

afterAll(async () => {
  if (!process.env.DATABASE_URL) return
  const { closeDatabase } = await import('@/infrastructure/db/client')
  await closeDatabase()
})

/** Returns an integration-safe public code. */
function scannerCode(): string {
  const suffix = randomUUID()
    .replaceAll('-', '')
    .slice(0, 4)
    .toUpperCase()
    .replaceAll(/[01IO]/g, '2')
  return `CB-${suffix}`
}

/**
 * Returns a fixed-width random decimal fragment.
 *
 * @param length - Required digit count.
 */
function randomDigits(length: number): string {
  return Math.floor(Math.random() * 10 ** length)
    .toString()
    .padStart(length, '0')
}
