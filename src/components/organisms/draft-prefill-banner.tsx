import { Notice } from '@/components/molecules/notice'
import { conversationHref } from '@/lib/inbox-url'
import Link from 'next/link'

type DraftPrefillBannerProps = {
  conversationId: string
  summary: string
}

/**
 * Tells the administrator that the form came from an inbox draft.
 *
 * @param props - Draft summary and the conversation it came from.
 * @param props.conversationId - Conversation to open for context.
 * @param props.summary - Model summary of the draft.
 */
export function DraftPrefillBanner({
  conversationId,
  summary,
}: DraftPrefillBannerProps): React.JSX.Element {
  return (
    <Notice tone="warning">
      <p className="font-semibold">
        Pedido desde la bandeja — revisa antes de guardar
      </p>
      <p className="mt-1">{summary}</p>
      <Link
        className="mt-2 inline-flex min-h-10 items-center font-semibold text-chocolate underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
        href={`${conversationHref(conversationId)}#vistas`}
      >
        Ver la conversación
      </Link>
    </Notice>
  )
}
