import type {
  OrderRepositories,
  OrderUnitOfWork,
} from '@/domain/orders/repositories'
import { db } from '@/infrastructure/db/client'

import { DrizzleOrderCustomerRepository } from './drizzle-order-customer-repository'
import { DrizzleOrderRepository } from './drizzle-order-repository'

/** Supplies transaction-scoped Drizzle repositories to the order domain. */
export class DrizzleOrderUnitOfWork implements OrderUnitOfWork {
  readonly #database: typeof db

  /**
   * Creates a unit of work around the application database singleton.
   *
   * @param database - Drizzle database client that opens transactions.
   */
  constructor(database: typeof db = db) {
    this.#database = database
  }

  /**
   * Runs all repository work in one PostgreSQL transaction.
   *
   * @param work - Domain orchestration using transaction-scoped repositories.
   */
  async runInTransaction<T>(
    work: (repositories: OrderRepositories) => Promise<T>
  ): Promise<T> {
    return this.#database.transaction(async (transaction) =>
      work({
        customers: new DrizzleOrderCustomerRepository(transaction),
        orders: new DrizzleOrderRepository(transaction),
      })
    )
  }
}
