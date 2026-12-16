import { TranscriptMessage } from '@/components/organisms/transcript-message'
import type { MessageRow } from '@/domain/inbox/views'
import { formatMexicoDayLabel, mexicoCityDayKey } from '@/lib/inbox-format'

type ConversationTranscriptProps = {
  messages: MessageRow[]
  now: Date
}

/**
 * Read-only transcript: incoming messages on the left, outgoing on the right,
 * day separators, and media markers styled apart from text.
 *
 * @param props - Messages oldest first, and the current instant.
 * @param props.messages - Messages to show, oldest first.
 * @param props.now - Current instant, used for day labels.
 */
export function ConversationTranscript({
  messages,
  now,
}: ConversationTranscriptProps): React.JSX.Element {
  if (messages.length === 0) {
    return (
      <p className="rounded-[20px] border border-cacao/20 bg-white p-5 text-sm text-cacao">
        Todavía no hay mensajes en esta conversación.
      </p>
    )
  }

  const items: React.JSX.Element[] = []
  let previousDay: string | null = null
  for (const message of messages) {
    const day = mexicoCityDayKey(message.sentAt)
    if (day !== previousDay) {
      previousDay = day
      items.push(
        <li className="flex justify-center py-2" key={`day-${message.id}`}>
          <time
            className="rounded-full bg-cacao/10 px-3 py-1 text-xs font-semibold text-cacao capitalize"
            dateTime={message.sentAt.toISOString()}
          >
            {formatMexicoDayLabel(message.sentAt, now)}
          </time>
        </li>
      )
    }
    items.push(<TranscriptMessage key={message.id} message={message} />)
  }

  return (
    <ol aria-label="Mensajes de la conversación" className="space-y-2">
      {items}
    </ol>
  )
}
