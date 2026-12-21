import {
  buildCalendarEvent,
  decideCalendarAction,
  type OrderCalendarClient,
} from '@/domain/orders/calendar-sync'
import type { OrderWithRelations } from '@/domain/orders/types'

/** Most orders one "Sincronizar todo" run touches. */
export const SYNC_ALL_LIMIT = 200

const MAX_ERROR_LENGTH = 300

export type OrderCalendarSyncResult =
  | 'created'
  | 'deleted'
  | 'disabled'
  | 'failed'
  | 'missing'
  | 'none'
  | 'updated'

export type SyncAllResult = {
  disabled: boolean
  failed: number
  synced: number
}

/** Persistence the sync needs; implemented over Drizzle in production. */
export interface OrderCalendarStore {
  listOrderIdsNeedingSync(today: string, limit: number): Promise<string[]>
  loadOrder(orderId: string): Promise<OrderWithRelations | null>
  recordStatus(patch: {
    lastError?: string | null
    lastSyncAt?: Date
    lastSyncCount?: number
  }): Promise<void>
  saveSync(
    orderId: string,
    values: { calendarSyncedAt: Date; googleEventId: string | null }
  ): Promise<void>
}

type OrderCalendarSyncDependencies = {
  appUrl: string
  /** Null when sync is off (no calendar configured). */
  client: OrderCalendarClient | null
  now?: () => Date
  store: OrderCalendarStore
  today: () => string
}

/** Keeps one calendar event per confirmed or delivered order. */
export class OrderCalendarSync {
  readonly #appUrl: string
  readonly #client: OrderCalendarClient | null
  readonly #now: () => Date
  readonly #store: OrderCalendarStore
  readonly #today: () => string

  /**
   * Creates the sync service with replaceable ports.
   *
   * @param dependencies - Collaborators used by every sync.
   * @param dependencies.appUrl - Public panel URL for the order link.
   * @param dependencies.client - Calendar provider, or null when sync is off.
   * @param dependencies.now - Clock, replaceable in tests.
   * @param dependencies.store - Order persistence and status storage.
   * @param dependencies.today - Today's date (YYYY-MM-DD) in Mexico City.
   */
  constructor({
    appUrl,
    client,
    now,
    store,
    today,
  }: OrderCalendarSyncDependencies) {
    this.#appUrl = appUrl
    this.#client = client
    this.#now = now ?? ((): Date => new Date())
    this.#store = store
    this.#today = today
  }

  /** Whether a calendar is configured, so syncing does anything. */
  get enabled(): boolean {
    return this.#client !== null
  }

  /**
   * Brings the calendar event of one order up to date. Never throws: a
   * failure is recorded in the integration status and returned as `failed`.
   *
   * @param orderId - Order identifier.
   */
  async syncOrder(orderId: string): Promise<OrderCalendarSyncResult> {
    if (!this.#client) return 'disabled'
    try {
      const result = await this.#apply(this.#client, orderId)
      if (
        result === 'created' ||
        result === 'deleted' ||
        result === 'updated'
      ) {
        await this.#store.recordStatus({
          lastError: null,
          lastSyncAt: this.#now(),
          lastSyncCount: 1,
        })
      }
      return result
    } catch (error) {
      await this.#recordError(error)
      return 'failed'
    }
  }

  /**
   * Syncs every order whose event is missing or stale, one at a time.
   *
   * Never throws; the outcome is written to the integration status.
   */
  async syncAll(): Promise<SyncAllResult> {
    const client = this.#client
    if (!client) return { disabled: true, failed: 0, synced: 0 }

    let ids: string[]
    try {
      ids = await this.#store.listOrderIdsNeedingSync(
        this.#today(),
        SYNC_ALL_LIMIT
      )
    } catch (error) {
      await this.#recordError(error)
      return { disabled: false, failed: 1, synced: 0 }
    }

    let failed = 0
    let firstError: string | null = null
    let synced = 0
    for (const id of ids) {
      try {
        await this.#apply(client, id)
        synced += 1
      } catch (error) {
        failed += 1
        firstError ??= describeError(error)
      }
    }

    await this.#store.recordStatus({
      lastError: firstError,
      lastSyncAt: this.#now(),
      lastSyncCount: synced,
    })
    return { disabled: false, failed, synced }
  }

  /**
   * Applies the calendar action for one order and stores the result.
   *
   * @param client - Calendar provider.
   * @param orderId - Order identifier.
   */
  async #apply(
    client: OrderCalendarClient,
    orderId: string
  ): Promise<OrderCalendarSyncResult> {
    // Taken before loading: an edit made while syncing stays newer than this.
    const startedAt = this.#now()
    const order = await this.#store.loadOrder(orderId)
    if (!order) return 'missing'

    const action = decideCalendarAction(order)
    if (action === 'none') return 'none'

    if (action === 'delete') {
      if (order.googleEventId) await client.remove(order.googleEventId)
      await this.#store.saveSync(orderId, {
        calendarSyncedAt: startedAt,
        googleEventId: null,
      })
      return 'deleted'
    }

    const event = buildCalendarEvent(order, this.#appUrl)
    if (action === 'update' && order.googleEventId) {
      const found = await client.update(order.googleEventId, event)
      if (found) {
        await this.#store.saveSync(orderId, {
          calendarSyncedAt: startedAt,
          googleEventId: order.googleEventId,
        })
        return 'updated'
      }
    }

    // New order, or its event was deleted by hand in Google Calendar.
    const googleEventId = await client.create(event)
    await this.#store.saveSync(orderId, {
      calendarSyncedAt: startedAt,
      googleEventId,
    })
    return 'created'
  }

  /**
   * Records a failure in the integration status without throwing.
   *
   * @param error - Original failure.
   */
  async #recordError(error: unknown): Promise<void> {
    try {
      await this.#store.recordStatus({ lastError: describeError(error) })
    } catch {
      // The status row is best effort; the original error is what matters.
    }
  }
}

/**
 * Turns a failure into a short message safe to store and show.
 *
 * @param error - Original failure.
 */
function describeError(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Error desconocido'
  return message.slice(0, MAX_ERROR_LENGTH)
}
