'use client'

import { cn } from '@/lib/utils'
import { useLinkStatus } from 'next/link'

/**
 * Thin bar along the bottom of a `Link` that lights up while its page loads.
 * Always rendered and toggled by opacity, so it never shifts the layout.
 * Must be a descendant of the `Link`, which needs `relative` positioning.
 */
export function LinkPendingBar(): React.JSX.Element {
  const { pending } = useLinkStatus()
  return (
    <span
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-caramelo transition-opacity duration-150',
        pending ? 'opacity-100 motion-safe:animate-pulse' : 'opacity-0'
      )}
    />
  )
}
