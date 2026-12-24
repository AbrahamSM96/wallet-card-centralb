import { ActionLink } from '@/components/atoms/action-link'
import { Notice } from '@/components/molecules/notice'
import { PageHeader } from '@/components/molecules/page-header'
import { TabLink } from '@/components/molecules/tab-link'
import { AnalyzePendingPanel } from '@/components/organisms/analyze-pending-panel'
import { ConversationPane } from '@/components/organisms/conversation-pane'
import { ConversationSearch } from '@/components/organisms/conversation-search'
import { InboxConversationRow } from '@/components/organisms/inbox-conversation-row'
import { InboxDraftCard } from '@/components/organisms/inbox-draft-card'
import { DraftListFocus, InboxFocus } from '@/components/organisms/inbox-focus'
import { InboxStatusStrip } from '@/components/organisms/inbox-status-strip'
import type {
  ConversationDetail,
  ConversationRow,
  DraftRow,
  IntegrationStatusView,
} from '@/domain/inbox/views'
import { draftHref } from '@/lib/inbox-url'
import { cn } from '@/lib/utils'
import { MessagesSquare } from 'lucide-react'

export type InboxTab = 'borradores' | 'conversaciones'

type InboxListTemplateProps = {
  /** Chats with unseen messages or queued for analysis. */
  analysisPending: number
  conversations: ConversationRow[]
  drafts: DraftRow[]
  /** The open chat was reached from a draft card. */
  fromDrafts: boolean
  /** Draft card to mark after returning from its chat, or null. */
  highlightedDraftId: string | null
  now: Date
  /** Upper bound of an older message page in the open chat, or null. */
  olderThan: Date | null
  query: string
  /** Conversation open in the chat pane, or null for the list alone. */
  selected: ConversationDetail | null
  status: IntegrationStatusView
  tab: InboxTab
}

/**
 * Composes the inbox: reader status, pending drafts, and the conversations
 * split view (list next to the open chat). The tab, the query and the open
 * chat live in the URL.
 *
 * @param props - Lists, status, current tab and search text.
 * @param props.analysisPending - Chats waiting for AI analysis.
 * @param props.conversations - Conversations for the current search.
 * @param props.drafts - Pending drafts, newest first.
 * @param props.fromDrafts - Whether the open chat came from a draft card.
 * @param props.highlightedDraftId - Draft card to mark and scroll to.
 * @param props.now - Current instant.
 * @param props.olderThan - Older message page bound of the open chat.
 * @param props.query - Conversation search text.
 * @param props.selected - Conversation open in the chat pane.
 * @param props.status - Reader and AI status.
 * @param props.tab - Visible tab.
 */
export function InboxListTemplate({
  analysisPending,
  conversations,
  drafts,
  fromDrafts,
  highlightedDraftId,
  now,
  olderThan,
  query,
  selected,
  status,
  tab,
}: InboxListTemplateProps): React.JSX.Element {
  // From an open chat, the tab lands on that chat's pending draft card.
  const returnDraft = selected?.drafts.find(
    (draft) => draft.status === 'pending'
  )
  // A marked draft that is no longer pending was converted or dismissed.
  const staleDraft =
    highlightedDraftId !== null &&
    !drafts.some((draft) => draft.id === highlightedDraftId)
  const focusId =
    tab === 'conversaciones'
      ? selected
        ? 'conversation-heading'
        : null
      : highlightedDraftId
        ? staleDraft
          ? 'borrador-aviso'
          : `borrador-${highlightedDraftId}`
        : null

  return (
    <div className="space-y-6">
      <InboxFocus
        clearDraftParam={highlightedDraftId !== null}
        focusId={focusId}
        navigationKey={`${tab}:${selected?.conversation.id ?? ''}:${highlightedDraftId ?? ''}`}
      />

      <PageHeader
        description="Pedidos que la IA arma con tus chats de WhatsApp. Tú revisas cada uno: nada se crea sin tu confirmación."
        eyebrow="Ventas"
        title="Bandeja"
      />

      <InboxStatusStrip now={now} status={status} />

      {status.aiConfigured ? (
        <AnalyzePendingPanel aiConfigured pending={analysisPending} />
      ) : null}

      <nav
        aria-label="Vistas de la bandeja"
        className="flex scroll-mt-6 gap-2"
        id="vistas"
      >
        <TabLink
          current={tab === 'borradores'}
          href={
            returnDraft
              ? draftHref(returnDraft.id)
              : '/admin/bandeja?tab=borradores#vistas'
          }
        >
          Borradores <span className="tabular-nums">({drafts.length})</span>
        </TabLink>
        <TabLink
          current={tab === 'conversaciones'}
          href="/admin/bandeja?tab=conversaciones#vistas"
        >
          Conversaciones
        </TabLink>
      </nav>

      {tab === 'conversaciones' ? (
        <section
          aria-label="Conversaciones"
          className="grid h-[calc(100dvh-7rem)] min-h-[520px] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[24px] border border-cacao/15 bg-white lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]"
        >
          <div
            className={cn(
              'min-h-0 min-w-0 flex-col border-cacao/15 lg:flex lg:border-r',
              selected ? 'hidden' : 'flex'
            )}
          >
            <div className="shrink-0 border-b border-cacao/15 p-3">
              <ConversationSearch query={query} />
            </div>
            {conversations.length === 0 ? (
              <div className="p-3">
                <Notice tone="info">
                  {query
                    ? 'No encontramos conversaciones con ese nombre o teléfono.'
                    : 'Todavía no hay conversaciones. Aparecerán cuando la Mac sincronice WhatsApp.'}
                </Notice>
              </div>
            ) : (
              <ul
                aria-label="Lista de conversaciones"
                className="relative min-h-0 flex-1 divide-y divide-cacao/10 overflow-y-auto"
              >
                {conversations.map((row) => (
                  <li key={row.id}>
                    <InboxConversationRow
                      now={now}
                      query={query}
                      row={row}
                      selected={row.id === selected?.conversation.id}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div
            className={cn(
              'min-h-0 min-w-0 lg:block',
              selected ? 'block' : 'hidden'
            )}
          >
            {selected ? (
              <ConversationPane
                aiConfigured={status.aiConfigured}
                detail={selected}
                fromDrafts={fromDrafts}
                key={selected.conversation.id}
                now={now}
                olderThan={olderThan}
                query={query}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 bg-crema/60 p-8 text-center">
                <MessagesSquare
                  aria-hidden="true"
                  className="size-10 text-caramelo"
                />
                <p className="font-semibold">Elige una conversación</p>
                <p className="max-w-xs text-sm text-cacao">
                  Ábrela aquí para leer el pedido sin salir de la lista.
                </p>
              </div>
            )}
          </div>
        </section>
      ) : (
        <section
          aria-label="Borradores pendientes"
          className="scroll-mt-6 space-y-4 rounded-[24px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cacao"
          id="borradores"
          tabIndex={-1}
        >
          <DraftListFocus ids={drafts.map((draft) => draft.id)} />
          {staleDraft ? (
            <div
              className="scroll-mt-6 rounded-[20px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cacao"
              id="borrador-aviso"
              tabIndex={-1}
            >
              <Notice tone="info">
                Ese borrador ya no está pendiente: se convirtió en pedido o se
                descartó.
              </Notice>
            </div>
          ) : null}
          {drafts.length === 0 ? (
            <div className="space-y-3 rounded-[24px] border border-cacao/15 bg-white p-6">
              <p className="font-semibold">No hay borradores pendientes.</p>
              <p className="text-sm text-cacao">
                Cuando un chat tenga un pedido, la IA lo arma aquí para que lo
                revises. Si no llega nada, revisa el estado de arriba o busca el
                chat en Conversaciones.
              </p>
              <ActionLink
                href="/admin/bandeja?tab=conversaciones#vistas"
                variant="secondary"
              >
                Ver conversaciones
              </ActionLink>
            </div>
          ) : (
            <ul className="grid gap-4">
              {drafts.map((draft) => (
                <li key={draft.id}>
                  <InboxDraftCard
                    draft={draft}
                    highlighted={draft.id === highlightedDraftId}
                    now={now}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
