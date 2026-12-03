import type {
  ProductRecipeItem,
  ProductRecipeItemInput,
} from '@/domain/costing/types'
import { db } from '@/infrastructure/db/client'
import { productRecipeItems } from '@/infrastructure/db/schema'
import { asc, eq } from 'drizzle-orm'

/** Returns every product recipe row for costing calculations. */
export async function listProductRecipeItems(): Promise<ProductRecipeItem[]> {
  return db
    .select()
    .from(productRecipeItems)
    .orderBy(asc(productRecipeItems.productId))
}

/**
 * Returns the recipe rows for one product.
 *
 * @param productId - Product slug.
 */
export async function getProductRecipeItems(
  productId: string
): Promise<ProductRecipeItem[]> {
  return db
    .select()
    .from(productRecipeItems)
    .where(eq(productRecipeItems.productId, productId))
    .orderBy(asc(productRecipeItems.id))
}

/**
 * Reports whether a product already has at least one recipe row.
 *
 * @param productId - Product slug.
 */
export async function productHasRecipe(productId: string): Promise<boolean> {
  const rows = await db
    .select({ id: productRecipeItems.id })
    .from(productRecipeItems)
    .where(eq(productRecipeItems.productId, productId))
    .limit(1)
  return rows.length > 0
}

/**
 * Replaces every recipe row for one product in a single transaction.
 *
 * @param productId - Product slug.
 * @param items - Validated recipe rows.
 */
export async function replaceProductRecipeItems(
  productId: string,
  items: ProductRecipeItemInput[]
): Promise<void> {
  await db.transaction(async (transaction) => {
    await transaction
      .delete(productRecipeItems)
      .where(eq(productRecipeItems.productId, productId))

    if (items.length === 0) return
    await transaction.insert(productRecipeItems).values(
      items.map((item) => ({
        preparationId: item.preparationId,
        productId,
        quantity: item.quantity,
        supplyId: item.supplyId,
      }))
    )
  })
}
