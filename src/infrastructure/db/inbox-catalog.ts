import type { CatalogEntry } from '@/domain/inbox/types'
import { db } from '@/infrastructure/db/client'
import { products } from '@/infrastructure/db/schema'
import { asc, eq } from 'drizzle-orm'

/** Lists active products as compact catalog entries for the model. */
export async function listActiveCatalogEntries(): Promise<CatalogEntry[]> {
  return db
    .select({
      id: products.id,
      name: products.name,
      priceCents: products.priceCents,
    })
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.sortOrder), asc(products.name))
}
