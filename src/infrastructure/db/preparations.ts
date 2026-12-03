import type {
  Preparation,
  PreparationItem,
  PreparationItemInput,
  PreparationWriteInput,
} from '@/domain/costing/types'
import { db } from '@/infrastructure/db/client'
import {
  preparationItems,
  preparations,
  productRecipeItems,
} from '@/infrastructure/db/schema'
import { asc, count, eq } from 'drizzle-orm'

export type PreparationWithItems = Preparation & {
  items: PreparationItem[]
}

/** Returns every preparation in name order for the admin panel. */
export async function listPreparations(): Promise<Preparation[]> {
  return db.select().from(preparations).orderBy(asc(preparations.name))
}

/**
 * Returns every preparation item for costing calculations.
 *
 * @param preparationId - Optional preparation filter.
 */
export async function listPreparationItems(
  preparationId?: string
): Promise<PreparationItem[]> {
  if (preparationId) {
    return db
      .select()
      .from(preparationItems)
      .where(eq(preparationItems.preparationId, preparationId))
      .orderBy(asc(preparationItems.id))
  }

  return db.select().from(preparationItems).orderBy(asc(preparationItems.id))
}

/**
 * Finds one preparation by identifier.
 *
 * @param id - Preparation identifier.
 */
export async function getPreparationById(
  id: string
): Promise<Preparation | null> {
  const rows = await db
    .select()
    .from(preparations)
    .where(eq(preparations.id, id))
    .limit(1)
  return rows[0] ?? null
}

/**
 * Loads one preparation together with its supply rows.
 *
 * @param id - Preparation identifier.
 */
export async function getPreparationWithItems(
  id: string
): Promise<PreparationWithItems | null> {
  const [preparationRows, itemRows] = await Promise.all([
    db.select().from(preparations).where(eq(preparations.id, id)).limit(1),
    listPreparationItems(id),
  ])
  const preparation = preparationRows[0]
  return preparation ? { ...preparation, items: itemRows } : null
}

/**
 * Counts the product recipes that reference a preparation.
 *
 * @param preparationId - Preparation identifier.
 */
export async function countPreparationUsage(
  preparationId: string
): Promise<number> {
  const rows = await db
    .select({ value: count() })
    .from(productRecipeItems)
    .where(eq(productRecipeItems.preparationId, preparationId))
  return Number(rows[0]?.value ?? 0)
}

/**
 * Creates a preparation and its supply rows in one transaction.
 *
 * @param input - Validated preparation values.
 * @param items - Supplies and quantities used by the preparation.
 */
export async function createPreparation(
  input: PreparationWriteInput,
  items: PreparationItemInput[]
): Promise<string> {
  return db.transaction(async (transaction) => {
    const rows = await transaction
      .insert(preparations)
      .values(input)
      .returning({ id: preparations.id })
    const preparation = rows[0]
    if (!preparation) throw new Error('No se pudo crear la preparación.')

    await transaction.insert(preparationItems).values(
      items.map((item) => ({
        preparationId: preparation.id,
        quantity: item.quantity,
        supplyId: item.supplyId,
      }))
    )
    return preparation.id
  })
}

/**
 * Replaces a preparation and all of its supply rows atomically.
 *
 * @param id - Existing preparation identifier.
 * @param input - Validated preparation values.
 * @param items - Supplies and quantities used by the preparation.
 */
export async function updatePreparation(
  id: string,
  input: PreparationWriteInput,
  items: PreparationItemInput[]
): Promise<boolean> {
  return db.transaction(async (transaction) => {
    const rows = await transaction
      .update(preparations)
      .set(input)
      .where(eq(preparations.id, id))
      .returning({ id: preparations.id })
    if (rows.length === 0) return false

    await transaction
      .delete(preparationItems)
      .where(eq(preparationItems.preparationId, id))
    await transaction.insert(preparationItems).values(
      items.map((item) => ({
        preparationId: id,
        quantity: item.quantity,
        supplyId: item.supplyId,
      }))
    )
    return true
  })
}
