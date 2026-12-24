'use client'

import { useEffect, useRef, useState } from 'react'

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]'

/**
 * Moves keyboard focus to an element, making it focusable first when it is
 * a plain container (a card, a heading, a section).
 *
 * @param element - Element to focus, or null to do nothing.
 */
function focusElement(element: HTMLElement | null): void {
  if (!element) return
  if (!element.matches(FOCUSABLE)) element.setAttribute('tabindex', '-1')
  element.focus()
}

type InboxFocusProps = {
  /** Drops the `d` param after landing, so a reload shows a clean list. */
  clearDraftParam: boolean
  /** Element to focus after a hash navigation; null focuses the hash target. */
  focusId: string | null
  /** Changes on every inbox navigation so the effect runs again. */
  navigationKey: string
}

/**
 * Hash links only scroll; this puts keyboard and screen-reader focus where
 * the scroll landed (the open chat, the marked draft card, the returned
 * conversation row). The tab bar anchor (`#vistas`) keeps focus on the tab.
 *
 * @param props - Focus target and navigation key.
 * @param props.clearDraftParam - Whether to drop `d` from the URL.
 * @param props.focusId - Element to focus instead of the hash target.
 * @param props.navigationKey - Identity of the current inbox view.
 */
export function InboxFocus({
  clearDraftParam,
  focusId,
  navigationKey,
}: InboxFocusProps): null {
  useEffect(() => {
    const hash = decodeURIComponent(window.location.hash.slice(1))
    if (!hash) return
    const id = focusId ?? (hash === 'vistas' ? null : hash)
    if (id) focusElement(document.getElementById(id))

    if (clearDraftParam) {
      const url = new URL(window.location.href)
      url.searchParams.delete('d')
      url.hash = ''
      window.history.replaceState(null, '', url)
    }
  }, [clearDraftParam, focusId, navigationKey])

  return null
}

type DraftListFocusProps = {
  /** Pending draft ids in display order. */
  ids: string[]
}

/**
 * Discarding a draft unmounts its card and drops focus to the page body;
 * this moves focus to the card that took its place and announces it.
 *
 * @param props - Current draft ids.
 * @param props.ids - Pending draft ids in display order.
 */
export function DraftListFocus({
  ids,
}: DraftListFocusProps): React.JSX.Element {
  const previous = useRef(ids)
  const [message, setMessage] = useState('')
  const key = ids.join(',')

  useEffect(() => {
    const current = key ? key.split(',') : []
    const gone = previous.current.findIndex((id) => !current.includes(id))
    previous.current = current
    if (gone === -1) return

    setMessage('Borrador descartado.')
    // Only recover focus that was lost; never pull it from where the admin is.
    if (document.activeElement && document.activeElement !== document.body) {
      return
    }
    const nextId = current[Math.min(gone, current.length - 1)]
    focusElement(
      document.getElementById(nextId ? `borrador-${nextId}` : 'borradores')
    )
  }, [key])

  return (
    <p aria-live="polite" className="sr-only">
      {message}
    </p>
  )
}
