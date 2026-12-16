'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

type PendingHintProps = {
  children: ReactNode
}

/**
 * Shows a spinner and a hint while the surrounding form's action runs.
 * Must be rendered inside the `<form>`.
 *
 * @param props - Hint content.
 * @param props.children - Text shown while pending.
 */
export function PendingHint({
  children,
}: PendingHintProps): React.JSX.Element | null {
  const { pending } = useFormStatus()
  if (!pending) return null
  return (
    <p
      aria-live="polite"
      className="mt-3 flex items-center gap-2 text-sm text-cacao"
    >
      <span
        aria-hidden="true"
        className="size-4 shrink-0 animate-spin rounded-full border-2 border-caramelo border-t-transparent motion-reduce:animate-none"
      />
      {children}
    </p>
  )
}
