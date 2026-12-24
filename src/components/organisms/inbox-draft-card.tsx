import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import { DismissDraftControl } from '@/components/organisms/dismiss-draft-control'
import type { DraftRow } from '@/domain/inbox/views'
import {
  ORDER_CHANNEL_LABELS,
  ORDER_FULFILLMENT_LABELS,
} from '@/domain/orders/types'
import {
  formatMexicoTime,
  formatRelativeTime,
  isLowConfidence,
} from '@/lib/inbox-format'
import { conversationHref } from '@/lib/inbox-url'
import { formatDeliveryDate } from '@/lib/order-dates'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type InboxDraftCardProps = {
  draft: DraftRow
  /** Marks the card the admin just came back to from its chat. */
  highlighted?: boolean
  now: Date
}

/**
 * One pending order draft: who wrote, what they want, and the actions.
 *
 * @param props - Draft row and the current instant.
 * @param props.draft - Pending draft from the inbox list.
 * @param props.highlighted - Whether to mark the card as just visited.
 * @param props.now - Current instant, used for relative times.
 */
export function InboxDraftCard({
  draft,
  highlighted = false,
  now,
}: InboxDraftCardProps): React.JSX.Element {
  const { conversation, extraction } = draft
  const name =
    conversation.contactName ??
    conversation.customerName ??
    'Contacto sin nombre'
  const deliveryDate = extraction?.deliveryDate ?? null
  const confidencePercent = Math.round(draft.confidence * 100)

  return (
    <article
      aria-current={highlighted ? 'true' : undefined}
      className={cn(
        'scroll-mt-6 space-y-4 rounded-[20px] border bg-white p-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cacao sm:p-5',
        highlighted
          ? 'border-chocolate ring-2 ring-caramelo'
          : 'border-cacao/20'
      )}
      id={`borrador-${draft.id}`}
      tabIndex={-1}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold">{name}</h2>
          <p className="text-sm text-cacao tabular-nums">
            {conversation.contactPhone ?? 'Sin teléfono'}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {highlighted ? <Badge tone="amber">Vienes de este chat</Badge> : null}
          <Badge>{ORDER_CHANNEL_LABELS[conversation.channel]}</Badge>
          {isLowConfidence(draft.confidence) ? (
            <Badge tone="amber">Revisar con cuidado</Badge>
          ) : null}
        </div>
      </header>

      <p className="text-sm">{draft.summary}</p>

      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold text-cacao">Productos detectados</dt>
          <dd className="mt-1">
            {extraction && extraction.items.length > 0
              ? extraction.items
                  .map((item) => `${item.quantity} × ${item.name}`)
                  .join(' · ')
              : 'Sin productos detectados'}
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-cacao">Entrega</dt>
          <dd className="mt-1">
            {deliveryDate
              ? formatDeliveryDate(deliveryDate)
              : 'Fecha por confirmar'}
            {extraction?.deliveryTime ? ` · ${extraction.deliveryTime}` : ''}
            {extraction?.fulfillment
              ? ` · ${ORDER_FULFILLMENT_LABELS[extraction.fulfillment]}`
              : ''}
          </dd>
        </div>
      </dl>

      <p className="text-xs text-cacao">
        Último mensaje{' '}
        <time dateTime={draft.messagesThrough.toISOString()}>
          {formatRelativeTime(draft.messagesThrough, now)}
        </time>{' '}
        a las {formatMexicoTime(draft.messagesThrough)} · confianza{' '}
        {confidencePercent}%
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <ActionLink href={`/admin/pedidos/nuevo?borrador=${draft.id}`}>
          Crear pedido
        </ActionLink>
        <Link
          className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-chocolate underline underline-offset-4 hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
          href={`${conversationHref(conversation.id, { fromDrafts: true })}#vistas`}
        >
          Ver conversación
        </Link>
        <DismissDraftControl draftId={draft.id} />
      </div>
    </article>
  )
}
