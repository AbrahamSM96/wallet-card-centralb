'use client'

import { cn } from '@/lib/utils'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useRef } from 'react'

type NavLinkProps = {
  children: ReactNode
  exact?: boolean
  href: string
  /** Accessible name and tooltip, for icon-only links. */
  label?: string
}

/**
 * Renders a compact admin navigation link that highlights the current section.
 *
 * @param props - Link destination and label.
 * @param props.children - Visible label.
 * @param props.exact - Only match the exact path (used by the dashboard link).
 * @param props.href - Internal destination.
 * @param props.label - Accessible name and tooltip for icon-only links.
 */
export function NavLink({
  children,
  exact = false,
  href,
  label,
}: NavLinkProps): React.JSX.Element {
  const pathname = usePathname()
  const linkRef = useRef<HTMLAnchorElement>(null)
  const isActive = exact
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`)

  // On narrow screens the nav scrolls sideways; bring the active tab into view
  // horizontally only, so the page itself never jumps.
  useEffect(() => {
    const link = linkRef.current
    const nav = link?.parentElement
    if (!isActive || !link || !nav) return

    const overflowsLeft = link.offsetLeft < nav.scrollLeft
    const overflowsRight =
      link.offsetLeft + link.offsetWidth > nav.scrollLeft + nav.clientWidth
    if (overflowsLeft || overflowsRight) {
      nav.scrollLeft =
        link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2
    }
  }, [isActive])

  return (
    <Link
      aria-current={isActive ? 'page' : undefined}
      aria-label={label}
      className={cn(
        'shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none',
        isActive
          ? 'bg-noche font-semibold text-white shadow-sm'
          : 'text-chocolate hover:bg-crema hover:text-chocolate'
      )}
      href={href}
      ref={linkRef}
      title={label}
    >
      {children}
    </Link>
  )
}
