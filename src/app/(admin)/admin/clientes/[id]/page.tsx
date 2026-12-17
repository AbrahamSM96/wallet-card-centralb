import { CustomerDetailTemplate } from '@/components/templates/customer-detail-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getAdminSettings,
  getCustomerDetail,
} from '@/infrastructure/db/admin-dashboard'
import { listCustomerOrders } from '@/infrastructure/db/orders'
import { notFound } from 'next/navigation'
import { z } from 'zod'

type CustomerDetailPageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ sellar?: string | string[] }>
}

/**
 * Renders one customer and every card action.
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted customer route parameter.
 * @param props.searchParams - Untrusted scanner mode query.
 */
export default async function CustomerDetailPage({
  params,
  searchParams,
}: CustomerDetailPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const [routeParams, query] = await Promise.all([params, searchParams])
  const parsed = z.uuid().safeParse(routeParams.id)
  if (!parsed.success) notFound()

  const [customer, settings, orders] = await Promise.all([
    getCustomerDetail(parsed.data),
    getAdminSettings(),
    listCustomerOrders(parsed.data),
  ])
  if (!customer || !settings) notFound()

  return (
    <CustomerDetailTemplate
      customer={customer}
      rewardPlan={{
        firstRewardText: settings.firstRewardText,
        rewardText: settings.rewardText,
        stampsPerReward: settings.stampsPerReward,
      }}
      orders={orders}
      scanMode={query.sellar === '1'}
    />
  )
}
