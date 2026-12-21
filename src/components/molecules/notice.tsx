import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'

type NoticeProps = {
  children: ReactNode
  tone: 'danger' | 'info' | 'warning'
}

const toneClasses = {
  danger: 'border-error/40 bg-error-suave text-error',
  info: 'border-cacao/20 bg-white text-chocolate',
  warning: 'border-caramelo/50 bg-caramelo/15 text-chocolate',
}

/**
 * Renders a persistent, non-error notice (status, warning, or hint).
 *
 * @param props - Notice content and tone.
 * @param props.children - Notice body.
 * @param props.tone - Neutral information, a warning, or something overdue.
 */
export function Notice({ children, tone }: NoticeProps): React.JSX.Element {
  return (
    <div
      className={cn(
        'rounded-[20px] border px-4 py-3 text-sm',
        toneClasses[tone]
      )}
    >
      {children}
    </div>
  )
}
