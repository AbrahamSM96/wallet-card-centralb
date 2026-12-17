import { OrderDetailTemplate } from '@/components/templates/order-detail-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getOrderDetail } from '@/infrastructure/db/orders'
import { notFound } from 'next/navigation'
import { z } from 'zod'

type OrderDetailPageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders one order with its payments, totals, status actions, and stamp state.
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted order route parameter.
 * @param props.searchParams - `aviso=no-editable` when the edit page bounced here.
 */
export default async function OrderDetailPage({
  params,
  searchParams,
}: OrderDetailPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const parsed = z.uuid().safeParse((await params).id)
  if (!parsed.success) notFound()

  const [detail, query] = await Promise.all([
    getOrderDetail(parsed.data),
    searchParams,
  ])
  if (!detail) notFound()

  return (
    <OrderDetailTemplate
      detail={detail}
      showNotEditableNotice={query.aviso === 'no-editable' && !detail.editable}
    />
  )
}
