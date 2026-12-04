import { OrderService } from '@/domain/orders/order-service'
import { drizzleProductSnapshotProvider } from '@/infrastructure/db/order-product-snapshots'
import { DrizzleOrderUnitOfWork } from '@/infrastructure/db/repositories/drizzle-order-unit-of-work'
import { loyaltyService } from '@/infrastructure/loyalty-service'

export const orderService = new OrderService({
  catalog: drizzleProductSnapshotProvider,
  loyalty: loyaltyService,
  unitOfWork: new DrizzleOrderUnitOfWork(),
})
