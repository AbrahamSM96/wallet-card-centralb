import { db } from '@/infrastructure/db/client'
import { cards } from '@/infrastructure/db/schema'
import { and, eq, isNull } from 'drizzle-orm'

export type WalletWalletSerialStore = {
  clear(cardId: string, serialNumber: string): Promise<void>
  find(cardId: string): Promise<string | null>
  reserve(cardId: string, serialNumber: string): Promise<string | null>
}

/** Finds and atomically reserves WalletWallet serials in Postgres. */
export const walletWalletSerialStore: WalletWalletSerialStore = {
  /**
   * Clears a serial only when it still belongs to the expected pass.
   *
   * @param cardId - Card identifier.
   * @param serialNumber - WalletWallet serial to clear.
   */
  async clear(cardId, serialNumber) {
    await db
      .update(cards)
      .set({ appleWalletSerial: null })
      .where(
        and(eq(cards.id, cardId), eq(cards.appleWalletSerial, serialNumber))
      )
  },

  /**
   * Returns the card's current WalletWallet serial.
   *
   * @param cardId - Card identifier.
   */
  async find(cardId) {
    const rows = await db
      .select({ serialNumber: cards.appleWalletSerial })
      .from(cards)
      .where(eq(cards.id, cardId))
      .limit(1)
    return rows[0]?.serialNumber ?? null
  },

  /**
   * Reserves the first WalletWallet serial written for a card.
   *
   * @param cardId - Card identifier.
   * @param serialNumber - Newly created WalletWallet serial.
   */
  async reserve(cardId, serialNumber) {
    const rows = await db
      .update(cards)
      .set({ appleWalletSerial: serialNumber })
      .where(and(eq(cards.id, cardId), isNull(cards.appleWalletSerial)))
      .returning({ serialNumber: cards.appleWalletSerial })
    if (rows[0]?.serialNumber) return rows[0].serialNumber

    const current = await db
      .select({ serialNumber: cards.appleWalletSerial })
      .from(cards)
      .where(eq(cards.id, cardId))
      .limit(1)
    return current[0]?.serialNumber ?? null
  },
}
