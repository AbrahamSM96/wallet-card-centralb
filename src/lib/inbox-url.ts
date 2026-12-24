export type ConversationHrefOptions = {
  /** Show messages sent strictly before this instant. */
  before?: Date | null
  /** Opened from a draft card, so the chat offers the way back to it. */
  fromDrafts?: boolean
  /** Conversation search text to keep the list filtered. */
  query?: string
}

/**
 * Builds the inbox URL that opens one conversation in the split view, next
 * to the conversation list.
 *
 * @param id - Conversation identifier, or null to show only the list.
 * @param options - Search text to keep, the draft origin, and an optional
 * older-messages cursor.
 */
export function conversationHref(
  id: string | null,
  options: ConversationHrefOptions = {}
): string {
  const params = new URLSearchParams({ tab: 'conversaciones' })
  if (options.query) params.set('q', options.query)
  if (id) params.set('c', id)
  if (id && options.fromDrafts) params.set('desde', 'borradores')
  if (id && options.before) params.set('antes', options.before.toISOString())
  return `/admin/bandeja?${params.toString()}`
}

/**
 * Builds the inbox URL that lands on one draft card and marks it.
 *
 * @param id - Draft identifier.
 */
export function draftHref(id: string): string {
  return `/admin/bandeja?tab=borradores&d=${id}#borrador-${id}`
}
