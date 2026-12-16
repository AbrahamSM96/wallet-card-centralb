import { ActionLink } from '@/components/atoms/action-link'
import { Notice } from '@/components/molecules/notice'
import { PageHeader } from '@/components/molecules/page-header'
import { ConversationTranscript } from '@/components/organisms/conversation-transcript'
import { DraftSummaryItem } from '@/components/organisms/draft-summary-item'
import { RequestAnalysisForm } from '@/components/organisms/request-analysis-form'
import type { AiQuotaStatus } from '@/domain/inbox/ai-quota'
import type { ConversationDetail } from '@/domain/inbox/views'
import { ORDER_CHANNEL_LABELS } from '@/domain/orders/types'
import { describeAiQuota, formatRelativeTime } from '@/lib/inbox-format'
import { formatMexicoDate } from '@/lib/order-dates'
import Link from 'next/link'

type ConversationDetailTemplateProps = {
  aiConfigured: boolean
  /** Latest AI provider quota, or null if never recorded. */
  aiQuota: AiQuotaStatus | null
  detail: ConversationDetail
  /** Set when the page shows messages older than a previous page. */
  olderThan: Date | null
  now: Date
}

/**
 * Composes one conversation: customer link, analysis controls, the drafts it
 * produced, and the read-only transcript.
 *
 * @param props - Conversation detail, AI availability, and paging context.
 * @param props.aiConfigured - Whether the AI can analyze chats.
 * @param props.aiQuota - Latest AI provider quota.
 * @param props.detail - Conversation, drafts, and one page of messages.
 * @param props.now - Current instant.
 * @param props.olderThan - Upper bound of an older page, or null for the latest.
 */
export function ConversationDetailTemplate({
  aiConfigured,
  aiQuota,
  detail,
  now,
  olderThan,
}: ConversationDetailTemplateProps): React.JSX.Element {
  const { conversation } = detail
  const quota = describeAiQuota(aiQuota, now)
  const name =
    conversation.contactName ??
    conversation.customerName ??
    'Contacto sin nombre'
  const phone = conversation.contactPhone ?? 'Sin teléfono'
  const olderHref = detail.nextBefore
    ? `/admin/bandeja/conversaciones/${conversation.id}?antes=${encodeURIComponent(detail.nextBefore.toISOString())}`
    : null

  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink
            href="/admin/bandeja?tab=conversaciones"
            variant="secondary"
          >
            Volver a la bandeja
          </ActionLink>
        }
        description={`${phone} · ${ORDER_CHANNEL_LABELS[conversation.channel]}`}
        eyebrow="Bandeja"
        title={name}
      />

      <section aria-labelledby="customer-heading" className="space-y-2">
        <h2 className="text-lg font-semibold" id="customer-heading">
          Cliente
        </h2>
        {conversation.customerId && conversation.customerName ? (
          <Link
            className="inline-flex min-h-11 items-center rounded-lg px-1 font-semibold underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
            href={`/admin/clientes/${conversation.customerId}`}
          >
            Ver cliente: {conversation.customerName}
          </Link>
        ) : (
          <p className="text-sm text-cacao">
            Este chat no está ligado a un cliente. Puedes crear el pedido con
            los datos del chat.
          </p>
        )}
      </section>

      <section aria-labelledby="analysis-heading" className="space-y-3">
        <h2 className="text-lg font-semibold" id="analysis-heading">
          Análisis con IA
        </h2>
        {aiConfigured ? null : (
          <Notice tone="warning">
            IA no configurada: revisa los chats a mano.
          </Notice>
        )}
        {quota ? <Notice tone={quota.tone}>{quota.message}</Notice> : null}
        {conversation.analysisFailures > 0 ? (
          <Notice tone="warning">
            La IA falló al analizar este chat ({conversation.analysisFailures}{' '}
            {conversation.analysisFailures === 1 ? 'intento' : 'intentos'}).
          </Notice>
        ) : null}
        <p className="text-sm text-cacao">
          {detail.analysisRequestedAt
            ? `Análisis pedido ${formatRelativeTime(detail.analysisRequestedAt, now)}, en cola.`
            : conversation.analyzedThroughAt
              ? `Último análisis hasta ${formatMexicoDate(conversation.analyzedThroughAt)}.`
              : 'Este chat todavía no se ha analizado.'}
        </p>
        <RequestAnalysisForm
          aiConfigured={aiConfigured}
          conversationId={conversation.id}
        />
      </section>

      <section aria-labelledby="drafts-heading" className="space-y-3">
        <h2 className="text-lg font-semibold" id="drafts-heading">
          Borradores de este chat
        </h2>
        {detail.drafts.length === 0 ? (
          <p className="text-sm text-cacao">Este chat no tiene borradores.</p>
        ) : (
          <ul className="grid gap-3">
            {detail.drafts.map((draft) => (
              <li key={draft.id}>
                <DraftSummaryItem draft={draft} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="messages-heading" className="space-y-3">
        <h2 className="text-lg font-semibold" id="messages-heading">
          Mensajes
        </h2>
        {olderThan ? (
          <Notice tone="info">
            <p>
              Mostrando mensajes anteriores al {formatMexicoDate(olderThan)}.
            </p>
            <Link
              className="mt-1 inline-flex min-h-10 items-center font-semibold underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
              href={`/admin/bandeja/conversaciones/${conversation.id}`}
            >
              Ver los mensajes más recientes
            </Link>
          </Notice>
        ) : null}
        {detail.hasMore && olderHref ? (
          <Link
            className="inline-flex min-h-11 items-center rounded-lg border border-cacao/30 bg-white px-4 text-sm font-medium text-chocolate hover:bg-crema focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
            href={olderHref}
          >
            Ver mensajes anteriores
          </Link>
        ) : null}
        <ConversationTranscript messages={detail.messages} now={now} />
      </section>
    </div>
  )
}
