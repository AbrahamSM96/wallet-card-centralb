import type { Product, ProductWriteInput } from '@/domain/catalog/product'
import { db } from '@/infrastructure/db/client'
import { products } from '@/infrastructure/db/schema'
import { asc, eq } from 'drizzle-orm'

/** Returns every product in menu order for the public catalog cache. */
export async function listProducts(): Promise<Product[]> {
  return db
    .select()
    .from(products)
    .orderBy(asc(products.sortOrder), asc(products.name))
}

/**
 * Finds one product by its stable slug.
 *
 * @param id - Product slug.
 */
export async function getProductById(id: string): Promise<Product | null> {
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1)
  return rows[0] ?? null
}

/**
 * Inserts a new catalog product.
 *
 * @param input - Validated product values.
 */
export async function createProduct(input: ProductWriteInput): Promise<void> {
  await db.insert(products).values(input)
}

/**
 * Updates an existing product without changing its stable id.
 *
 * @param id - Existing product slug.
 * @param input - Validated product values.
 */
export async function updateProduct(
  id: string,
  input: ProductWriteInput
): Promise<boolean> {
  const rows = await db
    .update(products)
    .set({
      active: input.active,
      category: input.category,
      costCents: input.costCents,
      description: input.description,
      emoji: input.emoji,
      featured: input.featured,
      fromColor: input.fromColor,
      name: input.name,
      priceCents: input.priceCents,
      sortOrder: input.sortOrder,
      toColor: input.toColor,
    })
    .where(eq(products.id, id))
    .returning({ id: products.id })
  return rows.length > 0
}
