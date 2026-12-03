import { readFile } from 'node:fs/promises'

import {
  buildCatalogImportPlan,
  diffImportedProduct,
  type ImportedProduct,
  type Product,
  type ProductFieldChange,
  productImportRowSchema,
} from '@/domain/catalog/product'
import { closeDatabase, db } from '@/infrastructure/db/client'
import { products } from '@/infrastructure/db/schema'
import { parseCsv } from '@/lib/csv'

const EXPECTED_HEADERS = [
  'id',
  'name',
  'category',
  'description',
  'price',
  'emoji',
  'from_color',
  'to_color',
  'active',
  'featured',
] as const

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const overwrite = args.includes('--overwrite')
const unknownFlag = args.find(
  (argument) =>
    argument.startsWith('--') &&
    argument !== '--dry-run' &&
    argument !== '--overwrite'
)
const csvPath = args.find((argument) => !argument.startsWith('--'))

try {
  if (unknownFlag) throw new Error(`Opción desconocida: ${unknownFlag}`)
  if (!csvPath) {
    throw new Error(
      'Uso: bun run catalog:import <ruta.csv> [--dry-run] [--overwrite]'
    )
  }

  const rawCsv = await readFile(csvPath, 'utf8')
  const rows = parseCsv(rawCsv)
  const header = rows[0]
  if (!header) throw new Error('El CSV está vacío.')

  validateHeader(header)
  const { errors, importedProducts } = parseProducts(rows.slice(1))
  if (errors.length > 0) {
    process.stdout.write(
      `No se escribió nada. Corrige estos errores:\n${errors.join('\n')}\n`
    )
    process.exitCode = 1
  } else {
    const existingProducts = await db.select().from(products)
    const existingById = new Map(
      existingProducts.map((product) => [product.id, product])
    )
    const plan = buildCatalogImportPlan(existingProducts, importedProducts)

    process.stdout.write(
      [
        `Productos leídos: ${importedProducts.length}`,
        `${dryRun ? 'Se crearían' : 'Se crearán'}: ${plan.created.length}`,
        `${dryRun ? 'Se actualizarían' : 'Se actualizarán'}: ${plan.updated.length}`,
        `Sin cambios: ${plan.unchanged.length}`,
      ].join('\n') + '\n'
    )
    printUpdated(plan.updated, existingById)
    printMissing(plan.missingFromCsv)

    if (dryRun) {
      process.stdout.write(
        plan.updated.length > 0 && !overwrite
          ? 'Dry run: no se escribió nada. Sin --overwrite, la importación real se negaría porque sobrescribiría cambios hechos en el panel.\n'
          : 'Dry run: no se escribió nada.\n'
      )
    } else if (plan.updated.length > 0 && !overwrite) {
      process.stderr.write(
        'Importación cancelada: el CRM es la fuente principal de precios y este CSV sobrescribiría cambios hechos en el panel. Revisa los cambios de arriba y usa --overwrite para forzar la escritura.\n'
      )
      process.exitCode = 1
    } else {
      await writeProducts([...plan.created, ...plan.updated])
      process.stdout.write(
        `Importación aplicada: ${plan.created.length} creados, ${plan.updated.length} actualizados.\n`
      )
    }
  }
} catch (error) {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`${message}\n`)
  process.exitCode = 1
} finally {
  await closeDatabase()
}

/**
 * Checks that every required column appears exactly once.
 *
 * @param header - First CSV row.
 */
function validateHeader(header: string[]): void {
  const counts = new Map<string, number>()
  for (const column of header) {
    counts.set(column, (counts.get(column) ?? 0) + 1)
  }

  const missing = EXPECTED_HEADERS.filter((column) => !counts.has(column))
  const expectedColumns = new Set<string>(EXPECTED_HEADERS)
  const unexpected = header.filter((column) => !expectedColumns.has(column))
  const duplicated = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([column]) => column)

  if (missing.length > 0 || unexpected.length > 0 || duplicated.length > 0) {
    const details = [
      missing.length > 0 ? `Faltan: ${missing.join(', ')}` : null,
      unexpected.length > 0 ? `Sobran: ${unexpected.join(', ')}` : null,
      duplicated.length > 0 ? `Duplicadas: ${duplicated.join(', ')}` : null,
    ].filter(Boolean)
    throw new Error(`Encabezado inválido. ${details.join('. ')}`)
  }
}

/**
 * Validates each CSV record and converts it into a product candidate.
 *
 * @param dataRows - CSV rows below the header.
 */
function parseProducts(dataRows: string[][]): {
  errors: string[]
  importedProducts: ImportedProduct[]
} {
  const errors: string[] = []
  const importedProducts: ImportedProduct[] = []
  const seenIds = new Map<string, number>()

  dataRows.forEach((row, index) => {
    const rowNumber = index + 2
    if (row.every((value) => value.trim() === '')) return

    const record = Object.fromEntries(
      EXPECTED_HEADERS.map((column, columnIndex) => [
        column,
        row[columnIndex] ?? '',
      ])
    )
    const parsed = productImportRowSchema.safeParse(record)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path.join('.') || 'fila'
        errors.push(`Fila ${rowNumber}, ${field}: ${issue.message}`)
      }
      return
    }

    const previousRow = seenIds.get(parsed.data.id)
    if (previousRow) {
      errors.push(
        `Fila ${rowNumber}, id: duplicado con la fila ${previousRow} (${parsed.data.id}).`
      )
      return
    }

    seenIds.set(parsed.data.id, rowNumber)
    importedProducts.push({ ...parsed.data, sortOrder: index })
  })

  return { errors, importedProducts }
}

/**
 * Writes changed rows in a single upsert transaction while preserving costs.
 *
 * @param changedProducts - Products that must be inserted or updated.
 */
async function writeProducts(
  changedProducts: ImportedProduct[]
): Promise<void> {
  if (changedProducts.length === 0) return

  await db.transaction(async (transaction) => {
    for (const product of changedProducts) {
      await transaction
        .insert(products)
        .values(product)
        .onConflictDoUpdate({
          set: {
            active: product.active,
            category: product.category,
            description: product.description,
            emoji: product.emoji,
            featured: product.featured,
            fromColor: product.fromColor,
            name: product.name,
            priceCents: product.priceCents,
            sortOrder: product.sortOrder,
            toColor: product.toColor,
            updatedAt: new Date(),
          },
          target: products.id,
        })
    }
  })
}

/**
 * Lists every field that a reimport would overwrite on existing products.
 *
 * @param updatedProducts - Products present in both the database and the CSV.
 * @param existingById - Persisted products indexed by id.
 */
function printUpdated(
  updatedProducts: ImportedProduct[],
  existingById: Map<string, Product>
): void {
  if (updatedProducts.length === 0) return

  const lines = updatedProducts.flatMap((product) => {
    const existing = existingById.get(product.id)
    if (!existing) return []

    const changes = diffImportedProduct(existing, product)
    return [`${product.id}: ${changes.map(formatChange).join(', ')}`]
  })

  process.stdout.write(
    `Cambios en productos existentes:\n${lines.join('\n')}\n`
  )
}

/**
 * Formats one field change for the import output.
 *
 * @param change - Field name with its previous and next values.
 */
function formatChange(change: ProductFieldChange): string {
  return `${change.field} ${change.from} → ${change.to}`
}

/**
 * Lists database products that are absent from the CSV without changing them.
 *
 * @param missingProducts - Existing products not present in the import.
 */
function printMissing(
  missingProducts: Array<{ id: string; name: string }>
): void {
  if (missingProducts.length === 0) return
  process.stdout.write(
    `En la base pero no en el CSV (no se modifican): ${missingProducts
      .map((product) => `${product.id} (${product.name})`)
      .join(', ')}\n`
  )
}
