import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import { ContactAvatar } from '@/components/atoms/contact-avatar'
import { ChatScrollArea } from '@/components/molecules/chat-scroll-area'
import { Notice } from '@/components/molecules/notice'
import { ConversationTranscript } from '@/components/organisms/conversation-transcript'
import { DraftSummaryItem } from '@/components/organisms/draft-summary-item'
import { RequestAnalysisForm } from '@/components/organisms/request-analysis-form'
import type { ConversationDetail } from '@/domain/inbox/views'
import { ORDER_CHANNEL_LABELS } from '@/domain/orders/types'
import { describeAnalysisFailure, formatRelativeTime } from '@/lib/inbox-format'
import { conversationHref, draftHref } from '@/lib/inbox-url'
import { formatMexicoDate } from '@/lib/order-dates'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

type ConversationPaneProps = {
  aiConfigured: boolean
  detail: ConversationDetail
  /** Opened from a draft card: the way back leads to that draft. */
  fromDrafts: boolean
  now: Date
  /** Set when the pane shows messages older than a previous page. */
  olderThan: Date | null
  /** Search text kept in links back to the list. */
  query: string
}

const linkClass =
  'inline-flex min-h-10 items-center font-semibold underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none'

/**
 * Chat pane of the inbox split view: contact header, a compact bar with
 * pending drafts and AI controls, and the read-only transcript filling the
 * rest. The AI quota lives in the inbox status strip, not here.
 *
 * @param props - Conversation detail, AI availability, and paging context.
 * @param props.aiConfigured - Whether the AI can analyze chats.
 * @param props.detail - Conversation, drafts, and one page of messages.
 * @param props.fromDrafts - Whether the chat was opened from a draft card.
 * @param props.now - Current instant.
 * @param props.olderThan - Upper bound of an older page, or null for the latest.
 * @param props.query - Conversation search text.
 */
export function ConversationPane({
  aiConfigured,
  detail,
  fromDrafts,
  now,
  olderThan,
  query,
}: ConversationPaneProps): React.JSX.Element {
  const { conversation } = detail
  const name =
    conversation.contactName ??
    conversation.customerName ??
    'Contacto sin nombre'
  const phone = conversation.contactPhone ?? 'Sin teléfono'
  const pendingDrafts = detail.drafts.filter(
    (draft) => draft.status === 'pending'
  )
  const pastDrafts = detail.drafts.filter((draft) => draft.status !== 'pending')
  const returnDraft = fromDrafts ? pendingDrafts[0] : undefined
  const analysisLine = detail.analysisRequestedAt
    ? `Análisis pedido ${formatRelativeTime(detail.analysisRequestedAt, now)}, en cola.`
    : conversation.analyzedThroughAt
      ? `Último análisis hasta ${formatMexicoDate(conversation.analyzedThroughAt)}.`
      : 'Este chat todavía no se ha analizado.'

  return (
    <section
      aria-labelledby="conversation-heading"
      className="flex h-full min-h-0 flex-col"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-cacao/15 bg-white px-3 py-2.5 sm:px-4">
        <Link
          aria-label={
            returnDraft
              ? 'Volver al borrador'
              : 'Volver a la lista de conversaciones'
          }
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-cacao hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none lg:hidden"
          href={
            returnDraft
              ? draftHref(returnDraft.id)
              : `${conversationHref(null, { query })}#conv-${conversation.id}`
          }
        >
          <ArrowLeft aria-hidden="true" className="size-5" />
        </Link>
        <ContactAvatar name={name} size="sm" />
        <div className="min-w-0 flex-1">
          <h2
            className="truncate rounded-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cacao"
            id="conversation-heading"
            tabIndex={-1}
          >
            {name}
          </h2>
          <p className="truncate text-xs text-cacao tabular-nums">
            {phone} · {ORDER_CHANNEL_LABELS[conversation.channel]}
            {conversation.customerId && conversation.customerName ? (
              <>
                {' · '}
                <Link
                  className="font-semibold text-chocolate underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
                  href={`/admin/clientes/${conversation.customerId}`}
                >
                  Ver cliente
                </Link>
              </>
            ) : (
              ' · Sin cliente ligado'
            )}
          </p>
        </div>
      </header>

      <div className="shrink-0 divide-y divide-cacao/10 border-b border-cacao/15 bg-white">
        {pendingDrafts.map((draft) => (
          <div
            className="flex items-start gap-3 px-3 py-2 sm:px-4"
            key={draft.id}
          >
            <details className="group min-w-0 flex-1">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none">
                <Badge tone="amber">Borrador</Badge>
                <span className="min-w-0 truncate text-sm group-open:hidden">
                  {draft.summary}
                </span>
                <span className="hidden text-xs text-cacao group-open:inline">
                  Último mensaje{' '}
                  {formatRelativeTime(draft.messagesThrough, now)}
                </span>
              </summary>
              <p className="pb-2 text-sm">{draft.summary}</p>
            </details>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
              <Link
                className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-chocolate underline underline-offset-4 hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
                href={draftHref(draft.id)}
              >
                {fromDrafts ? 'Volver al borrador' : 'Ver en borradores'}
              </Link>
              <ActionLink href={`/admin/pedidos/nuevo?borrador=${draft.id}`}>
                Crear pedido
              </ActionLink>
            </div>
          </div>
        ))}
        {conversation.analysisFailures > 0 ? (
          <div className="px-3 py-2 sm:px-4">
            <Notice tone="warning">
              {describeAnalysisFailure(
                conversation.analysisFailures,
                conversation.analysisErrorCode
              )}
            </Notice>
          </div>
        ) : null}
        <details className="group px-3 sm:px-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-sm text-cacao focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none">
            <span className="min-w-0 truncate">{analysisLine}</span>
            <span className="shrink-0 font-semibold text-chocolate underline underline-offset-4">
              <span className="group-open:hidden">Análisis con IA</span>
              <span className="hidden group-open:inline">Ocultar</span>
            </span>
          </summary>
          <div className="max-h-64 space-y-3 overflow-y-auto pb-3">
            <RequestAnalysisForm
              aiConfigured={aiConfigured}
              conversationId={conversation.id}
            />
            {pastDrafts.length > 0 ? (
              <ul aria-label="Borradores anteriores" className="grid gap-2">
                {pastDrafts.map((draft) => (
                  <li key={draft.id}>
                    <DraftSummaryItem draft={draft} now={now} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      </div>

      <ChatScrollArea
        scrollKey={`${conversation.id}:${olderThan?.toISOString() ?? ''}`}
      >
        <div className="mx-auto max-w-3xl space-y-3">
          {detail.hasMore && detail.nextBefore ? (
            <div className="flex justify-center">
              <Link
                className="inline-flex min-h-10 items-center rounded-full border border-cacao/30 bg-white px-4 text-sm font-medium text-chocolate hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
                href={conversationHref(conversation.id, {
                  before: detail.nextBefore,
                  fromDrafts,
                  query,
                })}
                scroll={false}
              >
                Ver mensajes anteriores
              </Link>
            </div>
          ) : null}
          <ConversationTranscript messages={detail.messages} now={now} />
          {olderThan ? (
            <Notice tone="info">
              <p>
                Mostrando mensajes anteriores al {formatMexicoDate(olderThan)}.
              </p>
              <Link
                className={linkClass}
                href={conversationHref(conversation.id, { fromDrafts, query })}
                scroll={false}
              >
                Ver los mensajes más recientes
              </Link>
            </Notice>
          ) : null}
        </div>
      </ChatScrollArea>
    </section>
  )
}
