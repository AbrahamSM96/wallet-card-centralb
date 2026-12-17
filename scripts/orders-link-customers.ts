import { OrderService } from '@/domain/orders/order-service'
import { closeDatabase, db } from '@/infrastructure/db/client'
import { drizzleProductSnapshotProvider } from '@/infrastructure/db/order-product-snapshots'
import { DrizzleOrderUnitOfWork } from '@/infrastructure/db/repositories/drizzle-order-unit-of-work'
import { orders } from '@/infrastructure/db/schema'
import { normalizeMexicanPhone } from '@/lib/claim-delivery'
import { and, asc, inArray, isNull } from 'drizzle-orm'

// One-time backfill: links confirmed and delivered orders without customer,
// creating draft customers for phones nobody owns yet.
const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const unknownFlag = args.find(
  (argument) => argument.startsWith('--') && argument !== '--dry-run'
)

// Linking never stamps, so the loyalty port must stay unused.
const orderService = new OrderService({
  catalog: drizzleProductSnapshotProvider,
  loyalty: { addStamp: rejectStamp },
  unitOfWork: new DrizzleOrderUnitOfWork(),
})

try {
  if (unknownFlag) throw new Error(`Opción desconocida: ${unknownFlag}`)

  const candidates = await db
    .select({
      contactName: orders.contactName,
      contactPhone: orders.contactPhone,
      id: orders.id,
      orderNumber: orders.orderNumber,
    })
    .from(orders)
    .where(
      and(
        isNull(orders.customerId),
        inArray(orders.status, ['confirmed', 'delivered'])
      )
    )
    .orderBy(asc(orders.createdAt))

  let linked = 0
  let skipped = 0
  for (const order of candidates) {
    const phone = normalizeMexicanPhone(order.contactPhone ?? '')
    if (!phone) {
      skipped += 1
      process.stdout.write(
        `${order.orderNumber}: sin celular válido (${order.contactPhone ?? 'vacío'}), se omite\n`
      )
      continue
    }
    if (dryRun) {
      linked += 1
      process.stdout.write(
        `${order.orderNumber}: se ligaría a ${phone} (${order.contactName})\n`
      )
      continue
    }

    const customer = await orderService.linkCustomer(order.id)
    if (customer) {
      linked += 1
      process.stdout.write(
        `${order.orderNumber}: ligado a ${customer.name} (${customer.phone})\n`
      )
    } else {
      skipped += 1
    }
  }

  process.stdout.write(
    [
      `Pedidos sin cliente: ${candidates.length}`,
      `${dryRun ? 'Se ligarían' : 'Ligados'}: ${linked}`,
      `Omitidos: ${skipped}`,
      dryRun ? 'Dry run: no se escribió nada.' : '',
    ].join('\n') + '\n'
  )
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : String(error)}\n`
  )
  process.exitCode = 1
} finally {
  await closeDatabase()
}

/** Fails loudly if the backfill ever tries to stamp an order. */
function rejectStamp(): Promise<never> {
  return Promise.reject(new Error('Backfill never stamps orders'))
}
