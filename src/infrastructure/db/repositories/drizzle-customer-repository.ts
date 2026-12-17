import { LoyaltyError } from '@/domain/loyalty/errors'
import type {
  CustomerProfile,
  CustomerRepository,
  NewCustomer,
} from '@/domain/loyalty/repositories'
import type { Customer } from '@/domain/loyalty/types'
import type { DatabaseExecutor } from '@/infrastructure/db/client'
import { customers } from '@/infrastructure/db/schema'
import { eq } from 'drizzle-orm'

import { isUniqueViolation } from './postgres-error'

/** Persists customer identity and privacy data through Drizzle. */
export class DrizzleCustomerRepository implements CustomerRepository {
  readonly #database: DatabaseExecutor

  /**
   * Creates the repository for one database or transaction executor.
   *
   * @param database - Drizzle executor used by every operation.
   */
  constructor(database: DatabaseExecutor) {
    this.#database = database
  }

  /**
   * Stores privacy acceptance during a public claim.
   *
   * @param customerId - Customer identifier.
   * @param acceptedAt - Acceptance time.
   */
  async acceptPrivacy(customerId: string, acceptedAt: Date): Promise<void> {
    await this.#database
      .update(customers)
      .set({ privacyAcceptedAt: acceptedAt })
      .where(eq(customers.id, customerId))
  }

  /**
   * Creates a customer and translates expected identity conflicts.
   *
   * @param input - Validated customer values.
   */
  async create(input: NewCustomer): Promise<Customer> {
    try {
      const rows = await this.#database
        .insert(customers)
        .values({
          birthday: input.birthday,
          email: input.email,
          name: input.name,
          phone: input.phone,
          privacyAcceptedAt: input.privacyAcceptedAt,
          registrationSource: input.source,
        })
        .returning({ id: customers.id })
      return rows[0]
    } catch (error) {
      throw translateIdentityConflict(error)
    }
  }

  /**
   * Returns the stored privacy acceptance time.
   *
   * @param customerId - Customer identifier.
   */
  async getPrivacyAcceptedAt(customerId: string): Promise<Date | null> {
    const rows = await this.#database
      .select({ privacyAcceptedAt: customers.privacyAcceptedAt })
      .from(customers)
      .where(eq(customers.id, customerId))
      .limit(1)
    return rows[0]?.privacyAcceptedAt ?? null
  }

  /**
   * Hides or restores a customer in the admin panel.
   *
   * @param customerId - Customer identifier.
   * @param deactivatedAt - Deactivation time, or null to reactivate.
   */
  async setDeactivatedAt(
    customerId: string,
    deactivatedAt: Date | null
  ): Promise<void> {
    await this.#database
      .update(customers)
      .set({ deactivatedAt })
      .where(eq(customers.id, customerId))
  }

  /**
   * Corrects customer identity data and translates identity conflicts.
   *
   * @param customerId - Customer identifier.
   * @param profile - Validated identity values.
   */
  async updateProfile(
    customerId: string,
    profile: CustomerProfile
  ): Promise<void> {
    try {
      await this.#database
        .update(customers)
        .set({
          birthday: profile.birthday,
          email: profile.email,
          name: profile.name,
          phone: profile.phone,
        })
        .where(eq(customers.id, customerId))
    } catch (error) {
      throw translateIdentityConflict(error)
    }
  }
}

/**
 * Maps email or phone unique violations to a domain error.
 *
 * @param error - Unknown database failure.
 */
function translateIdentityConflict(error: unknown): unknown {
  if (
    isUniqueViolation(error, 'customers_email_unique') ||
    isUniqueViolation(error, 'customers_phone_unique')
  ) {
    return new LoyaltyError(
      'CUSTOMER_ALREADY_EXISTS',
      'A customer with this email or phone already exists'
    )
  }
  return error
}
