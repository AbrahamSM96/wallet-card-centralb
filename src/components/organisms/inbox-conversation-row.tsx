import { ContactAvatar } from '@/components/atoms/contact-avatar'
import { LinkPendingBar } from '@/components/molecules/link-pending-bar'
import type { ConversationRow } from '@/domain/inbox/views'
import { formatChatListTime } from '@/lib/inbox-format'
import { conversationHref } from '@/lib/inbox-url'
import { cn } from '@/lib/utils'
import Link from 'next/link'

type InboxConversationRowProps = {
  now: Date
  /** Search text to keep in the link, so the list stays filtered. */
  query: string
  row: ConversationRow
  /** True when this conversation is open in the chat pane. */
  selected: boolean
}

/**
 * One chat in the conversation list, styled like a messaging app: avatar,
 * name, last message time and preview, plus draft and failure markers.
 *
 * @param props - Conversation row, selection, and the current instant.
 * @param props.now - Current instant, used for the last message time.
 * @param props.query - Search text kept in the link.
 * @param props.row - Conversation summary.
 * @param props.selected - Whether the chat pane shows this conversation.
 */
export function InboxConversationRow({
  now,
  query,
  row,
  selected,
}: InboxConversationRowProps): React.JSX.Element {
  const name = row.contactName ?? row.customerName ?? 'Contacto sin nombre'
  return (
    <Link
      aria-current={selected ? 'page' : undefined}
      className={cn(
        'relative flex scroll-mt-24 items-center gap-3 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none focus-visible:ring-inset',
        selected ? 'bg-crema' : 'hover:bg-crema/50'
      )}
      href={conversationHref(row.id, { query })}
      id={`conv-${row.id}`}
      scroll={false}
    >
      <ContactAvatar name={name} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate font-semibold">{name}</p>
          {row.lastMessageAt ? (
            <time
              className={cn(
                'shrink-0 text-xs tabular-nums',
                row.pendingDraftId
                  ? 'font-semibold text-chocolate'
                  : 'text-cacao'
              )}
              dateTime={row.lastMessageAt.toISOString()}
            >
              {formatChatListTime(row.lastMessageAt, now)}
            </time>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm text-cacao">
            {row.lastMessagePreview ?? row.contactPhone ?? 'Sin mensajes'}
          </p>
          {row.pendingDraftId ? (
            <span className="shrink-0 rounded-full bg-caramelo/20 px-2 py-0.5 text-xs font-semibold text-chocolate">
              Borrador
            </span>
          ) : null}
        </div>
        {row.analysisFailures > 0 ? (
          <p className="mt-0.5 text-xs font-semibold text-error">
            {row.analysisErrorCode === 'AI_REQUEST_TOO_LARGE'
              ? 'Chat muy grande para la IA'
              : 'La IA falló al analizar'}
          </p>
        ) : null}
      </div>
      <LinkPendingBar />
    </Link>
  )
}
