import { Badge } from '@/components/atoms/badge'
import type { ConversationRow } from '@/domain/inbox/views'
import { formatRelativeTime } from '@/lib/inbox-format'
import Link from 'next/link'

type InboxConversationRowProps = {
  now: Date
  row: ConversationRow
}

/**
 * One conversation in the search results, with draft and failure badges.
 *
 * @param props - Conversation row and the current instant.
 * @param props.now - Current instant, used for relative times.
 * @param props.row - Conversation summary.
 */
export function InboxConversationRow({
  now,
  row,
}: InboxConversationRowProps): React.JSX.Element {
  const name = row.contactName ?? row.customerName ?? 'Contacto sin nombre'
  return (
    <Link
      className="grid gap-2 rounded-[20px] border border-cacao/20 bg-white p-4 transition-colors hover:border-caramelo/60 hover:bg-crema/40 focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
      href={`/admin/bandeja/conversaciones/${row.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-sm text-cacao tabular-nums">
            {row.contactPhone ?? 'Sin teléfono'}
          </p>
        </div>
        {row.lastMessageAt ? (
          <time
            className="text-xs text-cacao"
            dateTime={row.lastMessageAt.toISOString()}
          >
            {formatRelativeTime(row.lastMessageAt, now)}
          </time>
        ) : null}
      </div>
      {row.lastMessagePreview ? (
        <p className="line-clamp-2 text-sm text-cacao">
          {row.lastMessagePreview}
        </p>
      ) : null}
      {row.pendingDraftId || row.analysisFailures > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {row.pendingDraftId ? (
            <Badge tone="amber">Borrador listo</Badge>
          ) : null}
          {row.analysisFailures > 0 ? (
            <Badge tone="red">
              {row.analysisErrorCode === 'AI_REQUEST_TOO_LARGE'
                ? 'Chat muy grande para la IA'
                : 'La IA falló al analizar'}
            </Badge>
          ) : null}
        </div>
      ) : null}
    </Link>
  )
}
