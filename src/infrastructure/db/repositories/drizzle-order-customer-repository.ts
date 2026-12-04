import type {
  OrderCustomer,
  OrderCustomerRepository,
} from '@/domain/orders/repositories'
import type { DatabaseExecutor } from '@/infrastructure/db/client'
import { cards, customers } from '@/infrastructure/db/schema'
import { and, eq, ne, sql } from 'drizzle-orm'

/** Looks up customers and cards on behalf of the order flow. */
export class DrizzleOrderCustomerRepository implements OrderCustomerRepository {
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
   * Finds the non-voided card of a customer.
   *
   * @param customerId - Customer identifier.
   */
  async findActiveCardId(customerId: string): Promise<string | null> {
    const rows = await this.#database
      .select({ id: cards.id })
      .from(cards)
      .where(and(eq(cards.customerId, customerId), ne(cards.status, 'voided')))
      .limit(1)
    return rows[0]?.id ?? null
  }

  /**
   * Finds a customer by id.
   *
   * @param customerId - Customer identifier.
   */
  async findById(customerId: string): Promise<OrderCustomer | null> {
    const rows = await this.#database
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
      })
      .from(customers)
      .where(eq(customers.id, customerId))
      .limit(1)
    return rows[0] ?? null
  }

  /**
   * Finds a customer whose phone ends with the same ten digits.
   *
   * @param phoneKey - Last ten digits of the searched phone.
   */
  async findByPhoneKey(phoneKey: string): Promise<OrderCustomer | null> {
    const rows = await this.#database
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
      })
      .from(customers)
      .where(
        sql`right(regexp_replace(${customers.phone}, '[^0-9]', '', 'g'), 10) = ${phoneKey}`
      )
      .limit(1)
    return rows[0] ?? null
  }
}
