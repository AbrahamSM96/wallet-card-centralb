import { updateOrderAction } from '@/app/(admin)/admin/pedidos/actions'
import { loadOrderCatalogOptions } from '@/app/(admin)/admin/pedidos/catalog-options'
import { draftFromOrder } from '@/components/organisms/order-form-model'
import { OrderFormTemplate } from '@/components/templates/order-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getOrderDetail } from '@/infrastructure/db/orders'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'

type EditOrderPageProps = {
  params: Promise<{ id: string }>
}

/**
 * Renders the edit form for an open order (quote or confirmed).
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted order route parameter.
 */
export default async function EditOrderPage({
  params,
}: EditOrderPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const parsed = z.uuid().safeParse((await params).id)
  if (!parsed.success) notFound()

  const [detail, catalog] = await Promise.all([
    getOrderDetail(parsed.data),
    loadOrderCatalogOptions(),
  ])
  if (!detail) notFound()
  if (!detail.editable) {
    redirect(`/admin/pedidos/${parsed.data}?aviso=no-editable`)
  }

  return (
    <OrderFormTemplate
      action={updateOrderAction}
      cancelHref={`/admin/pedidos/${parsed.data}`}
      catalog={catalog}
      draft={draftFromOrder(detail)}
      mode="edit"
      orderId={parsed.data}
      submitLabel="Guardar cambios"
      title={`Editar ${detail.order.orderNumber}`}
    />
  )
}
