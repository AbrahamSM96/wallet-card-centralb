import { ActionLink } from '@/components/atoms/action-link'
import { Notice } from '@/components/molecules/notice'
import { PageHeader } from '@/components/molecules/page-header'
import { TabLink } from '@/components/molecules/tab-link'
import { ConversationSearch } from '@/components/organisms/conversation-search'
import { InboxConversationRow } from '@/components/organisms/inbox-conversation-row'
import { InboxDraftCard } from '@/components/organisms/inbox-draft-card'
import { InboxStatusStrip } from '@/components/organisms/inbox-status-strip'
import type {
  ConversationRow,
  DraftRow,
  IntegrationStatusView,
} from '@/domain/inbox/views'

export type InboxTab = 'borradores' | 'conversaciones'

type InboxListTemplateProps = {
  conversations: ConversationRow[]
  drafts: DraftRow[]
  now: Date
  query: string
  status: IntegrationStatusView
  tab: InboxTab
}

/**
 * Composes the inbox: reader status, pending drafts, and the conversations
 * search. The tab and the query live in the URL.
 *
 * @param props - Lists, status, current tab and search text.
 * @param props.conversations - Conversations for the current search.
 * @param props.drafts - Pending drafts, newest first.
 * @param props.now - Current instant.
 * @param props.query - Conversation search text.
 * @param props.status - Reader and AI status.
 * @param props.tab - Visible tab.
 */
export function InboxListTemplate({
  conversations,
  drafts,
  now,
  query,
  status,
  tab,
}: InboxListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Pedidos que la IA arma con tus chats de WhatsApp. Tú revisas cada uno: nada se crea sin tu confirmación."
        eyebrow="Ventas"
        title="Bandeja"
      />

      <InboxStatusStrip now={now} status={status} />

      <nav aria-label="Vistas de la bandeja" className="flex gap-2">
        <TabLink
          current={tab === 'borradores'}
          href="/admin/bandeja?tab=borradores"
        >
          Borradores <span className="tabular-nums">({drafts.length})</span>
        </TabLink>
        <TabLink
          current={tab === 'conversaciones'}
          href="/admin/bandeja?tab=conversaciones"
        >
          Conversaciones
        </TabLink>
      </nav>

      {tab === 'conversaciones' ? (
        <section aria-label="Conversaciones" className="space-y-4">
          <ConversationSearch query={query} />
          {conversations.length === 0 ? (
            <Notice tone="info">
              {query
                ? 'No encontramos conversaciones con ese nombre o teléfono.'
                : 'Todavía no hay conversaciones. Aparecerán cuando la Mac sincronice WhatsApp.'}
            </Notice>
          ) : (
            <ul className="grid gap-3">
              {conversations.map((row) => (
                <li key={row.id}>
                  <InboxConversationRow now={now} row={row} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section aria-label="Borradores pendientes" className="space-y-4">
          {drafts.length === 0 ? (
            <div className="space-y-3 rounded-[24px] border border-cacao/15 bg-white p-6">
              <p className="font-semibold">No hay borradores pendientes.</p>
              <p className="text-sm text-cacao">
                Cuando un chat tenga un pedido, la IA lo arma aquí para que lo
                revises. Si no llega nada, revisa el estado de arriba o busca el
                chat en Conversaciones.
              </p>
              <ActionLink
                href="/admin/bandeja?tab=conversaciones"
                variant="secondary"
              >
                Ver conversaciones
              </ActionLink>
            </div>
          ) : (
            <ul className="grid gap-4">
              {drafts.map((draft) => (
                <li key={draft.id}>
                  <InboxDraftCard draft={draft} now={now} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
