import { createOrderAction } from '@/app/(admin)/admin/pedidos/actions'
import { loadOrderCatalogOptions } from '@/app/(admin)/admin/pedidos/catalog-options'
import { emptyOrderDraft } from '@/components/organisms/order-form-model'
import { OrderFormTemplate } from '@/components/templates/order-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { mexicoCityToday } from '@/lib/order-dates'

/** Renders the form to create an order. */
export default async function NewOrderPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const catalog = await loadOrderCatalogOptions()
  return (
    <OrderFormTemplate
      action={createOrderAction}
      cancelHref="/admin/pedidos"
      catalog={catalog}
      draft={emptyOrderDraft(mexicoCityToday())}
      mode="create"
      submitLabel="Crear pedido"
      title="Nuevo pedido"
    />
  )
}
