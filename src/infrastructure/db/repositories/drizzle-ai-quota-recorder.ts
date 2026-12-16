import type {
  AiQuotaRecorder,
  AiQuotaSnapshot,
  AiRateLimit,
} from '@/domain/inbox/ai-quota'
import { db } from '@/infrastructure/db/client'
import { aiQuotaStatus } from '@/infrastructure/db/schema'

const QUOTA_KEY = 'default'

/** Stores the latest AI quota snapshot in the single `default` row. */
export class DrizzleAiQuotaRecorder implements AiQuotaRecorder {
  readonly #database: typeof db

  /**
   * Creates the recorder around the application database singleton.
   *
   * @param database - Drizzle database client.
   */
  constructor(database: typeof db = db) {
    this.#database = database
  }

  /**
   * Upserts the snapshot; an ok response (no rate limit) clears the window.
   *
   * @param snapshot - Quota read from the response headers.
   * @param rateLimit - Window set by a 429 response, or null.
   */
  async record(
    snapshot: AiQuotaSnapshot,
    rateLimit: AiRateLimit | null
  ): Promise<void> {
    const values = {
      ...snapshot,
      rateLimitKind: rateLimit?.kind ?? null,
      rateLimitedUntil: rateLimit?.until ?? null,
      updatedAt: new Date(),
    }
    await this.#database
      .insert(aiQuotaStatus)
      .values({ key: QUOTA_KEY, ...values })
      .onConflictDoUpdate({ set: values, target: aiQuotaStatus.key })
  }
}
