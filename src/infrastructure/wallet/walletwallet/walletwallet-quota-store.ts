import { db } from '@/infrastructure/db/client'
import { walletSyncStatus } from '@/infrastructure/db/schema'
import { and, eq, isNotNull } from 'drizzle-orm'

const APPLE_PROVIDER = 'apple'

export type WalletWalletQuotaStore = {
  clear(): Promise<void>
  findResetDate(): Promise<string | null>
  record(resetDate: string | null): Promise<void>
}

/** Persists the last WalletWallet quota reset date shown in the dashboard. */
export const walletWalletQuotaStore: WalletWalletQuotaStore = {
  /**
   * Hides the notice after a later successful Apple sync.
   */
  async clear() {
    await db
      .update(walletSyncStatus)
      .set({ quotaResetDate: null, updatedAt: new Date() })
      .where(
        and(
          eq(walletSyncStatus.provider, APPLE_PROVIDER),
          isNotNull(walletSyncStatus.quotaResetDate)
        )
      )
  },

  /** Returns the current WalletWallet quota reset date, if any. */
  async findResetDate() {
    const rows = await db
      .select({ resetDate: walletSyncStatus.quotaResetDate })
      .from(walletSyncStatus)
      .where(eq(walletSyncStatus.provider, APPLE_PROVIDER))
      .limit(1)
    return rows[0]?.resetDate ?? null
  },

  /**
   * Records a quota exhaustion response.
   *
   * @param resetDate - Date when WalletWallet's monthly quota resets.
   */
  async record(resetDate) {
    await db
      .insert(walletSyncStatus)
      .values({
        provider: APPLE_PROVIDER,
        quotaResetDate: resetDate,
      })
      .onConflictDoUpdate({
        set: { quotaResetDate: resetDate, updatedAt: new Date() },
        target: walletSyncStatus.provider,
      })
  },
}
