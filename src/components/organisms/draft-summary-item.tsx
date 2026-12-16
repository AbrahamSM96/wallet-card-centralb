import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import type { DraftStatus } from '@/domain/inbox/types'
import type { DraftRow } from '@/domain/inbox/views'
import { formatMexicoTime, formatRelativeTime } from '@/lib/inbox-format'

const DRAFT_STATUS_LABELS: Record<DraftStatus, string> = {
  accepted: 'Aceptado',
  dismissed: 'Descartado',
  pending: 'Pendiente',
}

const DRAFT_STATUS_TONES = {
  accepted: 'green',
  dismissed: 'stone',
  pending: 'amber',
} as const satisfies Record<DraftStatus, 'amber' | 'green' | 'stone'>

type DraftSummaryItemProps = {
  draft: DraftRow
  now: Date
}

/**
 * One draft of this conversation, with its status and, when pending, a link
 * to create the order.
 *
 * @param props - Draft row and the current instant.
 * @param props.draft - Draft to summarize.
 * @param props.now - Current instant.
 */
export function DraftSummaryItem({
  draft,
  now,
}: DraftSummaryItemProps): React.JSX.Element {
  return (
    <article className="space-y-2 rounded-[20px] border border-cacao/20 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={DRAFT_STATUS_TONES[draft.status]}>
          {DRAFT_STATUS_LABELS[draft.status]}
        </Badge>
        <time
          className="text-xs text-cacao"
          dateTime={draft.messagesThrough.toISOString()}
        >
          Último mensaje {formatRelativeTime(draft.messagesThrough, now)},{' '}
          {formatMexicoTime(draft.messagesThrough)}
        </time>
      </div>
      <p className="text-sm">{draft.summary}</p>
      {draft.status === 'pending' ? (
        <ActionLink href={`/admin/pedidos/nuevo?borrador=${draft.id}`}>
          Crear pedido
        </ActionLink>
      ) : null}
    </article>
  )
}
