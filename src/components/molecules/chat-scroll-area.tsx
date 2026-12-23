'use client'

import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'

type ChatScrollAreaProps = {
  children: ReactNode
  /** Changing it (another chat or page) jumps back to the newest message. */
  scrollKey: string
}

/**
 * Scrollable message area that starts at the bottom, like a chat app, so
 * the newest message is visible without scrolling.
 *
 * @param props - Messages and the key that resets the scroll.
 * @param props.children - Transcript content.
 * @param props.scrollKey - Identifies the conversation page on screen.
 */
export function ChatScrollArea({
  children,
  scrollKey,
}: ChatScrollAreaProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (element) element.scrollTop = element.scrollHeight
  }, [scrollKey])

  return (
    <div
      className="relative min-h-0 flex-1 overflow-y-auto bg-crema/60 px-3 py-4 sm:px-6"
      ref={ref}
    >
      {children}
    </div>
  )
}
