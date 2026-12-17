import type {
  NewDraftCustomer,
  OrderCustomer,
  OrderCustomerRepository,
} from '@/domain/orders/repositories'
import type { DatabaseExecutor } from '@/infrastructure/db/client'
import { cards, customers } from '@/infrastructure/db/schema'
import { and, eq, ne, sql } from 'drizzle-orm'

const customerFields = {
  id: customers.id,
  name: customers.name,
  phone: customers.phone,
}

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
   * Inserts a draft customer; a concurrent insert of the same phone wins.
   *
   * @param input - Contact name and canonical phone.
   */
  async createDraft(input: NewDraftCustomer): Promise<OrderCustomer> {
    const inserted = await this.#database
      .insert(customers)
      .values({
        birthday: null,
        name: input.name,
        phone: input.phone,
        registrationSource: 'order',
      })
      .onConflictDoNothing({ target: customers.phone })
      .returning(customerFields)
    if (inserted[0]) return inserted[0]

    const existing = await this.#database
      .select(customerFields)
      .from(customers)
      .where(eq(customers.phone, input.phone))
      .limit(1)
    return existing[0]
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
