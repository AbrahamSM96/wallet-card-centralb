import type { MessageRow } from '@/domain/inbox/views'
import { formatMexicoTime } from '@/lib/inbox-format'
import { cn } from '@/lib/utils'

type TranscriptMessageProps = {
  message: MessageRow
}

/**
 * One bubble in the conversation transcript.
 *
 * @param props - Message to show.
 * @param props.message - Message row.
 */
export function TranscriptMessage({
  message,
}: TranscriptMessageProps): React.JSX.Element {
  const outgoing = message.direction === 'out'
  const isMedia = message.kind === 'media'
  return (
    <li className={cn('flex', outgoing ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-3.5 py-2 text-sm shadow-sm sm:max-w-[70%]',
          outgoing
            ? 'rounded-br-md bg-noche text-white'
            : 'rounded-bl-md border border-cacao/20 bg-white text-chocolate',
          isMedia && 'italic'
        )}
      >
        <p className="sr-only">{outgoing ? 'Central Brownies:' : 'Cliente:'}</p>
        <p
          className={cn(
            'break-words whitespace-pre-wrap',
            isMedia &&
              cn(
                'rounded-lg border border-dashed px-2 py-1',
                outgoing
                  ? 'border-white/40 text-white/85'
                  : 'border-cacao/40 text-cacao'
              )
          )}
        >
          {message.body}
        </p>
        <time
          className={cn(
            'mt-1 block text-right text-[11px] tabular-nums',
            outgoing ? 'text-white/70' : 'text-cacao'
          )}
          dateTime={message.sentAt.toISOString()}
        >
          {formatMexicoTime(message.sentAt)}
        </time>
      </div>
    </li>
  )
}
