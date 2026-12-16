import {
  InboxListTemplate,
  type InboxTab,
} from '@/components/templates/inbox-list-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getIntegrationStatus,
  listConversations,
  listDrafts,
} from '@/infrastructure/db/inbox'

type InboxPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders the order-draft inbox: reader status, pending drafts, and the
 * conversations search (both driven by the URL).
 *
 * @param props - Next.js search parameters.
 * @param props.searchParams - Untrusted tab and search text.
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

  const [drafts, conversations, status] = await Promise.all([
    listDrafts('pending'),
    tab === 'conversaciones' ? listConversations(query) : Promise.resolve([]),
    getIntegrationStatus(),
  ])

  return (
    <InboxListTemplate
      conversations={conversations}
      drafts={drafts}
      now={new Date()}
      query={query}
      status={status}
      tab={tab}
    />
  )
}
