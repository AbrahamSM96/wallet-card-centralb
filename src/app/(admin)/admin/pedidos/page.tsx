import { OrderListTemplate } from '@/components/templates/order-list-template'
import { parseOrderListFilters } from '@/domain/orders/filters'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { countReadyToStamp, listOrders } from '@/infrastructure/db/orders'
import { mexicoCityToday } from '@/lib/order-dates'

type OrdersPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders the orders panel with URL-driven filters and the stamp notice.
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted URL search parameters.
 */
export default async function OrdersPage({
  searchParams,
}: OrdersPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const filters = parseOrderListFilters(await searchParams)
  const [rows, readyToStampCount] = await Promise.all([
    listOrders(filters),
    countReadyToStamp(),
  ])

  return (
    <OrderListTemplate
      filters={filters}
      readyToStampCount={readyToStampCount}
      rows={rows}
      today={mexicoCityToday()}
    />
  )
}
