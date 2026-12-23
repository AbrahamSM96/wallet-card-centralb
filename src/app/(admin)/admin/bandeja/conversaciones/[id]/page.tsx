import { conversationHref } from '@/lib/inbox-url'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'

type ConversationPageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

/**
 * Old standalone conversation URL. Conversations now open in the inbox
 * split view, so this redirects there and keeps the `antes` cursor.
 *
 * @param props - Dynamic route and search parameters.
 * @param props.params - Untrusted conversation identifier.
 * @param props.searchParams - Optional `antes` cursor for older messages.
 */
export default async function ConversationPage({
  params,
  searchParams,
}: ConversationPageProps): Promise<never> {
  const [routeParams, query] = await Promise.all([params, searchParams])
  const id = z.uuid().safeParse(routeParams.id)
  if (!id.success) notFound()

  const cursor =
    typeof query.antes === 'string'
      ? z.iso.datetime().safeParse(query.antes)
      : null
  redirect(
    conversationHref(id.data, {
      before: cursor?.success ? new Date(cursor.data) : null,
    })
  )
}
