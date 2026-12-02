import { randomUUID } from 'node:crypto'

import { eq } from 'drizzle-orm'
import { afterAll, describe, expect, it } from 'vitest'

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('admin customer search integration', () => {
  integrationTest(
    'finds a canonical phone from human-formatted digits',
    async () => {
      const { searchCustomers } = await import('./admin-dashboard')
      const { db } = await import('./client')
      const { customers } = await import('./schema')
      const { formatMexicanPhone } = await import('@/lib/claim-delivery')
      const suffix = randomUUID()
      const phone = `+52771${Date.now().toString().slice(-7)}`
      const rows = await db
        .insert(customers)
        .values({
          birthday: '1990-01-01',
          email: `${suffix}@search.integration.test`,
          name: `Search ${suffix}`,
          phone,
          privacyAcceptedAt: null,
        })
        .returning({ id: customers.id })
      const customer = rows[0]

      try {
        const results = await searchCustomers(formatMexicanPhone(phone))
        expect(results.some((result) => result.id === customer.id)).toBe(true)
      } finally {
        await db.delete(customers).where(eq(customers.id, customer.id))
      }
    }
  )

  integrationTest(
    'resolves active, flagged, voided, and missing public codes',
    async () => {
      const { findCardByPublicCode } = await import('./admin-dashboard')
      const { db } = await import('./client')
      const { cards, customers } = await import('./schema')
      const customerRows: Array<{ id: string }> = []
      const cardRows: Array<{ id: string }> = []
      const statuses = ['active', 'flagged', 'voided'] as const

      try {
        for (const status of statuses) {
          const suffix = randomUUID()
          const customer = (
            await db
              .insert(customers)
              .values({
                birthday: '1990-01-01',
                email: `${suffix}@scanner.integration.test`,
                name: `Scanner ${status}`,
                phone: `+5277${randomDigits(8)}`,
                privacyAcceptedAt: null,
              })
              .returning({ id: customers.id })
          )[0]
          const card = (
            await db
              .insert(cards)
              .values({
                customerId: customer.id,
                publicCode: scannerCode(),
                status,
              })
              .returning({ id: cards.id, publicCode: cards.publicCode })
          )[0]
          customerRows.push(customer)
          cardRows.push(card)

          await expect(findCardByPublicCode(card.publicCode)).resolves.toEqual({
            customerId: customer.id,
            status,
          })
        }
        await expect(findCardByPublicCode('CB-ZZZZ')).resolves.toBeNull()
      } finally {
        for (const card of cardRows) {
          await db.delete(cards).where(eq(cards.id, card.id))
        }
        for (const customer of customerRows) {
          await db.delete(customers).where(eq(customers.id, customer.id))
        }
      }
    }
  )
})

afterAll(async () => {
  if (!process.env.DATABASE_URL) return
  const { closeDatabase } = await import('./client')
  await closeDatabase()
})

/** Returns an integration-safe four-character public code. */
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
