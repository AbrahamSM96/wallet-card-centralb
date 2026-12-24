import {
  InboxListTemplate,
  type InboxTab,
} from '@/components/templates/inbox-list-template'
import { siteConfig } from '@/config/site'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getConversation,
  getIntegrationStatus,
  listConversations,
  listDrafts,
} from '@/infrastructure/db/inbox'
import { inboxService } from '@/infrastructure/inbox-service'
import type { Metadata } from 'next'
import { z } from 'zod'

type InboxPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Names each inbox view, so a tab change is announced by the route
 * announcer instead of repeating the site name.
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted tab.
 */
export async function generateMetadata({
  searchParams,
}: InboxPageProps): Promise<Metadata> {
  const { tab } = await searchParams
  const view = tab === 'conversaciones' ? 'Conversaciones' : 'Borradores'
  return { title: `${view} · Bandeja · ${siteConfig.name}` }
}

/**
 * Renders the order-draft inbox: reader status, pending drafts, and the
 * conversations split view (all driven by the URL).
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted tab, search text, open chat (`c`),
 * its draft origin (`desde`), older-messages cursor (`antes`) and the
 * draft to mark (`d`).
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
  const highlighted =
    tab === 'borradores' && typeof params.d === 'string'
      ? z.uuid().safeParse(params.d)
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
      fromDrafts={selected !== null && params.desde === 'borradores'}
      highlightedDraftId={highlighted?.success ? highlighted.data : null}
      now={new Date()}
      olderThan={selected ? (before ?? null) : null}
      query={query}
      selected={selected}
      status={status}
      tab={tab}
    />
  )
}
