import { createOrderAction } from '@/app/(admin)/admin/pedidos/actions'
import { loadOrderCatalogOptions } from '@/app/(admin)/admin/pedidos/catalog-options'
import { Notice } from '@/components/molecules/notice'
import { buildDraftPrefill } from '@/components/organisms/draft-prefill'
import { DraftPrefillBanner } from '@/components/organisms/draft-prefill-banner'
import {
  emptyOrderDraft,
  type OrderFormDraft,
} from '@/components/organisms/order-form-model'
import { OrderFormTemplate } from '@/components/templates/order-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getDraft } from '@/infrastructure/db/inbox'
import { mexicoCityToday } from '@/lib/order-dates'
import type { ReactNode } from 'react'
import { z } from 'zod'

type NewOrderPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders the form to create an order, optionally prefilled from an inbox
 * draft (`?borrador=<id>`). A draft that is no longer pending gets a notice
 * and an empty form.
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted `borrador` identifier.
 */
export default async function NewOrderPage({
  searchParams,
}: NewOrderPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const today = mexicoCityToday()
  const [params, catalog] = await Promise.all([
    searchParams,
    loadOrderCatalogOptions(),
  ])

  let draft: OrderFormDraft = emptyOrderDraft(today)
  let draftId: string | undefined
  let notice: ReactNode = null
  const requested = params.borrador
  if (typeof requested === 'string') {
    const parsed = z.uuid().safeParse(requested)
    const found = parsed.success ? await getDraft(parsed.data) : null
    if (!found) {
      notice = (
        <Notice tone="warning">
          No encontramos ese borrador. Captura el pedido a mano.
        </Notice>
      )
    } else if (found.status !== 'pending') {
      notice = (
        <Notice tone="warning">
          {found.status === 'accepted'
            ? 'Ese borrador ya se convirtió en pedido. El formulario está vacío.'
            : 'Ese borrador fue descartado. El formulario está vacío.'}
        </Notice>
      )
    } else {
      const prefill = buildDraftPrefill({ catalog, draft: found, today })
      if (prefill) {
        draft = prefill
        draftId = found.id
        notice = (
          <DraftPrefillBanner
            conversationId={found.conversation.id}
            summary={found.summary}
          />
        )
      } else {
        notice = (
          <Notice tone="warning">
            No pudimos leer el borrador. Captura el pedido a mano.
          </Notice>
        )
      }
    }
  }

  return (
    <OrderFormTemplate
      action={createOrderAction}
      cancelHref="/admin/pedidos"
      catalog={catalog}
      draft={draft}
      draftId={draftId}
      mode="create"
      notice={notice}
      submitLabel="Crear pedido"
      title="Nuevo pedido"
    />
  )
}
