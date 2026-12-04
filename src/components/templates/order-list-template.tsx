import { ActionLink } from '@/components/atoms/action-link'
import { PageHeader } from '@/components/molecules/page-header'
import { OrderListPanel } from '@/components/organisms/order-list-panel'
import type { OrderListFilters } from '@/domain/orders/filters'
import type { OrderListRow } from '@/domain/orders/views'
import Link from 'next/link'
import { Suspense } from 'react'

type OrderListTemplateProps = {
  filters: OrderListFilters
  readyToStampCount: number
  rows: OrderListRow[]
  today: string
}

/**
 * Composes the orders page: heading, stamp notice, and the filterable list.
 *
 * @param props - Filters, rows, stamp count, and Mexico City today.
 * @param props.filters - Filters parsed from the URL.
 * @param props.readyToStampCount - Delivered orders waiting for their stamp.
 * @param props.rows - Orders matching the filters.
 * @param props.today - Today's date in YYYY-MM-DD form.
 */
export function OrderListTemplate({
  filters,
  readyToStampCount,
  rows,
  today,
}: OrderListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink href="/admin/pedidos/nuevo">Nuevo pedido</ActionLink>
        }
        description="Cotizaciones, pedidos confirmados y entregas. Un pedido entregado se sella con el botón Sellar."
        eyebrow="Ventas"
        title="Pedidos"
      />
      {readyToStampCount > 0 && !filters.readyToStamp ? (
        <Link
          className="flex items-center justify-between gap-3 rounded-[20px] border border-caramelo/50 bg-caramelo/15 px-4 py-3 text-sm font-semibold text-chocolate transition-colors hover:bg-caramelo/25 focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
          href="/admin/pedidos?sellar=1"
        >
          <span>
            {readyToStampCount}{' '}
            {readyToStampCount === 1
              ? 'pedido listo para sellar'
              : 'pedidos listos para sellar'}
          </span>
          <span className="text-cacao underline underline-offset-4">Ver</span>
        </Link>
      ) : null}
      <Suspense
        fallback={
          <div className="rounded-[24px] border border-cacao/15 bg-white p-6 text-sm text-cacao">
            Cargando pedidos…
          </div>
        }
      >
        <OrderListPanel filters={filters} rows={rows} today={today} />
      </Suspense>
    </div>
  )
}
