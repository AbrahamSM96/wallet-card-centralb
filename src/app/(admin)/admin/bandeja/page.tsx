import {
  InboxListTemplate,
  type InboxTab,
} from '@/components/templates/inbox-list-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getConversation,
  getIntegrationStatus,
  listConversations,
  listDrafts,
} from '@/infrastructure/db/inbox'
import { inboxService } from '@/infrastructure/inbox-service'
import { z } from 'zod'

type InboxPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders the order-draft inbox: reader status, pending drafts, and the
 * conversations split view (all driven by the URL).
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted tab, search text, open chat (`c`)
 * and its older-messages cursor (`antes`).
 */
export default async function InboxPage({
  searchParams,
}: InboxPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const params = await searchParams
  const tab: InboxTab =
    params.tab === 'conversaciones' ? 'conversaciones' : 'borradores'
  const query =
    typeof params.q === 'string' ? params.q.trim().slice(0, 100) : ''

  const selectedId =
    tab === 'conversaciones' && typeof params.c === 'string'
      ? z.uuid().safeParse(params.c)
      : null
  const cursor =
    typeof params.antes === 'string'
      ? z.iso.datetime().safeParse(params.antes)
      : null
  const before = cursor?.success ? new Date(cursor.data) : undefined

  const [drafts, conversations, status, selected, analysis] = await Promise.all(
    [
      listDrafts('pending'),
      tab === 'conversaciones' ? listConversations(query) : Promise.resolve([]),
      getIntegrationStatus(),
      selectedId?.success
        ? getConversation(selectedId.data, before)
        : Promise.resolve(null),
      inboxService.countPendingAnalysis(),
    ]
  )

  return (
    <InboxListTemplate
      analysisPending={analysis.pending + analysis.queued}
      conversations={conversations}
      drafts={drafts}
      now={new Date()}
      olderThan={selected ? (before ?? null) : null}
      query={query}
      selected={selected}
      status={status}
      tab={tab}
    />
  )
}
