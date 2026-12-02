import { randomInt, randomUUID } from 'node:crypto'

import { and, eq, inArray } from 'drizzle-orm'
import { afterAll, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => ({ ip: '203.0.113.10' }))

vi.mock('next/headers', () => ({
  headers: vi.fn(() =>
    Promise.resolve(new Headers({ 'x-forwarded-for': request.ip }))
  ),
}))
vi.mock('next/navigation', () => ({
  redirect: vi.fn((url: string): never => {
    throw new Error(`REDIRECT:${url}`)
  }),
}))

const integrationTest = process.env.DATABASE_URL ? it : it.skip

describe('registerPublicCustomerAction integration', () => {
  integrationTest(
    'persists public source and safely rejects duplicates',
    async () => {
      const { registerPublicCustomerAction } = await import('./actions')
      const { db } = await import('@/infrastructure/db/client')
      const { cards, claimTokens, customers } =
        await import('@/infrastructure/db/schema')
      const suffix = randomUUID()
      const phone = randomPhone()
      const formData = registrationForm({
        email: `${suffix}@public-action.integration.test`,
        phone,
      })
      let customerId: string | undefined

      try {
        request.ip = `203.0.113.${randomInt(20, 100)}`
        await expect(
          registerPublicCustomerAction({}, formData)
        ).rejects.toThrow('REDIRECT:/c/')
        const customer = await db.query.customers.findFirst({
          where: eq(customers.phone, phone),
        })
        customerId = customer?.id
        expect(customer?.registrationSource).toBe('public')

        request.ip = `198.51.100.${randomInt(20, 100)}`
        const duplicate = await registerPublicCustomerAction({}, formData)
        expect(duplicate.error).toBe(
          'Ya tienes una tarjeta con ese teléfono o correo. Pídela en la tienda.'
        )
        expect(duplicate.error).not.toContain('/c/')
      } finally {
        if (customerId) {
          const customerCards = await db
            .select({ id: cards.id })
            .from(cards)
            .where(eq(cards.customerId, customerId))
          const cardIds = customerCards.map((card) => card.id)
          if (cardIds.length > 0) {
            await db
              .delete(claimTokens)
              .where(inArray(claimTokens.cardId, cardIds))
            await db.delete(cards).where(inArray(cards.id, cardIds))
          }
          await db.delete(customers).where(eq(customers.id, customerId))
        }
      }
    }
  )

  integrationTest(
    'rejects honeypot and a disabled registration switch',
    async () => {
      const { registerPublicCustomerAction } = await import('./actions')
      const { db } = await import('@/infrastructure/db/client')
      const { settings } = await import('@/infrastructure/db/schema')
      const spam = registrationForm()
      spam.set('website', 'https://spam.example')

      await expect(registerPublicCustomerAction({}, spam)).resolves.toEqual({
        error: 'Revisa los datos y acepta el aviso de privacidad.',
      })

      try {
        await db
          .update(settings)
          .set({ publicRegistrationEnabled: false })
          .where(eq(settings.id, 1))
        request.ip = `192.0.2.${randomInt(20, 100)}`
        await expect(
          registerPublicCustomerAction({}, registrationForm())
        ).resolves.toEqual({
          error:
            'El registro no está disponible por ahora. Pídela en la tienda.',
        })
      } finally {
        await db
          .update(settings)
          .set({ publicRegistrationEnabled: true })
          .where(eq(settings.id, 1))
      }
    }
  )

  integrationTest('rejects when 30 recent public rows exist', async () => {
    const { registerPublicCustomerAction } = await import('./actions')
    const { db } = await import('@/infrastructure/db/client')
    const { customers } = await import('@/infrastructure/db/schema')
    const marker = `${randomUUID()}@public-limit.integration.test`
    const phoneBase = randomInt(10_000, 99_999).toString()

    try {
      await db.insert(customers).values(
        Array.from({ length: 30 }, (_, index) => ({
          birthday: '1990-01-01',
          email: `${index}-${marker}`,
          name: `Public limit ${index}`,
          phone: `+529${phoneBase}${index.toString().padStart(4, '0')}`,
          privacyAcceptedAt: new Date(),
          registrationSource: 'public' as const,
        }))
      )
      request.ip = `203.0.113.${randomInt(101, 200)}`
      await expect(
        registerPublicCustomerAction({}, registrationForm())
      ).resolves.toEqual({
        error: 'Estamos recibiendo muchos registros. Intenta en un rato.',
      })
    } finally {
      await db.delete(customers).where(
        and(
          eq(customers.registrationSource, 'public'),
          inArray(
            customers.email,
            Array.from({ length: 30 }, (_, index) => `${index}-${marker}`)
          )
        )
      )
    }
  })
})

afterAll(async () => {
  if (!process.env.DATABASE_URL) return
  const { closeDatabase } = await import('@/infrastructure/db/client')
  await closeDatabase()
})

/**
 * Builds valid public action form data.
 *
 * @param overrides - Optional unique identity values.
 * @param overrides.email - Optional fixture email.
 * @param overrides.phone - Optional fixture phone.
 */
function registrationForm(
  overrides: { email?: string; phone?: string } = {}
): FormData {
  const formData = new FormData()
  formData.set('birthday', '1990-05-10')
  formData.set('email', overrides.email ?? `${randomUUID()}@integration.test`)
  formData.set('name', 'Cliente Público')
  formData.set('phone', overrides.phone ?? randomPhone())
  formData.set('privacyAccepted', 'on')
  formData.set('website', '')
  return formData
}

/** Returns a random canonical Mexican phone for isolated fixtures. */
function randomPhone(): string {
  return `+5299${randomInt(10_000_000, 99_999_999)}`
}
