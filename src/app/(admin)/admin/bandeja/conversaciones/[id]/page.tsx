import { ConversationDetailTemplate } from '@/components/templates/conversation-detail-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getConversation,
  getIntegrationStatus,
} from '@/infrastructure/db/inbox'
import { notFound } from 'next/navigation'
import { z } from 'zod'

type ConversationPageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Renders one conversation: transcript, drafts, customer link, and analysis.
 *
 * @param props - Dynamic route and search parameters.
 * @param props.params - Untrusted conversation identifier.
 * @param props.searchParams - Optional `antes` cursor for older messages.
 */
export default async function ConversationPage({
  params,
  searchParams,
}: ConversationPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const [routeParams, query] = await Promise.all([params, searchParams])
  const id = z.uuid().safeParse(routeParams.id)
  if (!id.success) notFound()

  const cursor =
    typeof query.antes === 'string'
      ? z.iso.datetime().safeParse(query.antes)
      : null
  const before = cursor?.success ? new Date(cursor.data) : undefined

  const [detail, status] = await Promise.all([
    getConversation(id.data, before),
    getIntegrationStatus(),
  ])
  if (!detail) notFound()

  return (
    <ConversationDetailTemplate
      aiConfigured={status.aiConfigured}
      aiQuota={status.aiQuota}
      detail={detail}
      now={new Date()}
      olderThan={before ?? null}
    />
  )
}
