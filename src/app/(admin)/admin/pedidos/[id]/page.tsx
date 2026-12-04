import { OrderDetailTemplate } from '@/components/templates/order-detail-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getOrderDetail } from '@/infrastructure/db/orders'
import { notFound } from 'next/navigation'
import { z } from 'zod'

type OrderDetailPageProps = {
  params: Promise<{ id: string }>
}

/**
 * Renders one order with its payments, totals, status actions, and stamp state.
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted order route parameter.
 */
export default async function OrderDetailPage({
  params,
}: OrderDetailPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const parsed = z.uuid().safeParse((await params).id)
  if (!parsed.success) notFound()

  const detail = await getOrderDetail(parsed.data)
  if (!detail) notFound()

  return <OrderDetailTemplate detail={detail} />
}
