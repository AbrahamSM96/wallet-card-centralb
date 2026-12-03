import type {
  Supply,
  SupplyPriceHistoryEntry,
  SupplyWriteInput,
} from '@/domain/costing/types'
import { db } from '@/infrastructure/db/client'
import {
  preparationItems,
  productRecipeItems,
  supplies,
  supplyPriceHistory,
} from '@/infrastructure/db/schema'
import { asc, count, desc, eq } from 'drizzle-orm'

/** Returns every supply grouped by kind and name for the admin panel. */
export async function listSupplies(): Promise<Supply[]> {
  return db
    .select()
    .from(supplies)
    .orderBy(asc(supplies.kind), asc(supplies.name))
}

/**
 * Finds one supply by identifier.
 *
 * @param id - Supply identifier.
 */
export async function getSupplyById(id: string): Promise<Supply | null> {
  const rows = await db
    .select()
    .from(supplies)
    .where(eq(supplies.id, id))
    .limit(1)
  return rows[0] ?? null
}

/**
 * Returns the purchase price history for one supply.
 *
 * @param supplyId - Supply identifier.
 */
export async function listSupplyPriceHistory(
  supplyId: string
): Promise<SupplyPriceHistoryEntry[]> {
  return db
    .select()
    .from(supplyPriceHistory)
    .where(eq(supplyPriceHistory.supplyId, supplyId))
    .orderBy(desc(supplyPriceHistory.recordedAt))
}

/**
 * Counts how many preparations and recipes reference a supply directly.
 *
 * @param supplyId - Supply identifier.
 */
export async function countSupplyUsage(supplyId: string): Promise<number> {
  const [preparationRows, recipeRows] = await Promise.all([
    db
      .select({ value: count() })
      .from(preparationItems)
      .where(eq(preparationItems.supplyId, supplyId)),
    db
      .select({ value: count() })
      .from(productRecipeItems)
      .where(eq(productRecipeItems.supplyId, supplyId)),
  ])

  return (
    Number(preparationRows[0]?.value ?? 0) + Number(recipeRows[0]?.value ?? 0)
  )
}

/**
 * Creates a supply and records its initial purchase presentation.
 *
 * @param input - Validated supply values.
 */
export async function createSupply(input: SupplyWriteInput): Promise<string> {
  return db.transaction(async (transaction) => {
    const rows = await transaction
      .insert(supplies)
      .values(input)
      .returning({ id: supplies.id })
    const supply = rows[0]
    if (!supply) throw new Error('No se pudo crear el insumo.')

    await transaction.insert(supplyPriceHistory).values({
      purchasePriceCents: input.purchasePriceCents,
      purchaseQuantity: input.purchaseQuantity,
      purchaseUnit: input.purchaseUnit,
      supplyId: supply.id,
    })
    return supply.id
  })
}

/**
 * Updates a supply and records a new history row when cost changes.
 *
 * @param id - Existing supply identifier.
 * @param input - Validated supply values.
 */
export async function updateSupply(
  id: string,
  input: SupplyWriteInput
): Promise<boolean> {
  return db.transaction(async (transaction) => {
    const existingRows = await transaction
      .select()
      .from(supplies)
      .where(eq(supplies.id, id))
      .limit(1)
    const existing = existingRows[0]
    if (!existing) return false

    await transaction.update(supplies).set(input).where(eq(supplies.id, id))

    const presentationChanged =
      existing.baseUnit !== input.baseUnit ||
      existing.purchasePriceCents !== input.purchasePriceCents ||
      existing.purchaseQuantity !== input.purchaseQuantity ||
      existing.purchaseUnit !== input.purchaseUnit

    if (presentationChanged) {
      await transaction.insert(supplyPriceHistory).values({
        purchasePriceCents: input.purchasePriceCents,
        purchaseQuantity: input.purchaseQuantity,
        purchaseUnit: input.purchaseUnit,
        supplyId: id,
      })
    }

    return true
  })
}
