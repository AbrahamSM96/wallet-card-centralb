'use client'

import { CountBadge } from '@/components/atoms/count-badge'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'

export type NavGroupItem = {
  /** Count shown next to the label (hidden when zero). */
  count?: number
  /** Screen-reader suffix that explains the count. */
  countLabel?: string
  href: string
  label: string
}

type NavGroupProps = {
  items: NavGroupItem[]
  label: string
}

/**
 * Checks whether a section link matches the current path or one of its
 * nested routes.
 *
 * @param pathname - Current route.
 * @param href - Section root.
 */
function isCurrentPath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/**
 * Renders an admin navigation group as a disclosure button with a menu of
 * section links. The button is highlighted when one of its sections is open.
 *
 * @param props - Group label and its sections.
 * @param props.items - Section links, in display order.
 * @param props.label - Visible group name.
 */
export function NavGroup({ items, label }: NavGroupProps): React.JSX.Element {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const isActive = items.some((item) => isCurrentPath(pathname, item.href))
  const totalCount = items.reduce((sum, item) => sum + (item.count ?? 0), 0)

  useEffect(() => {
    if (!isOpen) return

    /**
     * Closes the menu when the pointer lands outside the group.
     *
     * @param event - Document pointer event.
     */
    function handlePointerDown(event: PointerEvent): void {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    /**
     * Closes the menu on Escape and returns focus to its button.
     *
     * @param event - Document keyboard event.
     */
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return (): void => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div className="relative" ref={containerRef}>
      <button
        aria-controls={menuId}
        aria-expanded={isOpen}
        className={cn(
          'inline-flex shrink-0 items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none',
          isActive
            ? 'bg-noche font-semibold text-white shadow-sm'
            : 'text-chocolate hover:bg-crema hover:text-chocolate'
        )}
        onClick={() => setIsOpen((open) => !open)}
        ref={buttonRef}
        type="button"
      >
        {label}
        {totalCount > 0 ? (
          <CountBadge count={totalCount} label="pendientes" />
        ) : null}
        <svg
          aria-hidden="true"
          className={cn(
            'ml-1 size-4 transition-transform',
            isOpen && 'rotate-180'
          )}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {isOpen ? (
        <ul
          className="absolute top-full left-0 z-20 mt-1 min-w-44 rounded-xl border border-cacao/20 bg-white p-1 shadow-lg"
          id={menuId}
        >
          {items.map((item) => {
            const isCurrent = isCurrentPath(pathname, item.href)
            return (
              <li key={item.href}>
                <Link
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'flex items-center rounded-lg px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none',
                    isCurrent
                      ? 'bg-crema font-semibold text-chocolate'
                      : 'text-chocolate hover:bg-crema'
                  )}
                  href={item.href}
                  onClick={() => setIsOpen(false)}
                >
                  {item.label}
                  {item.count ? (
                    <CountBadge count={item.count} label={item.countLabel} />
                  ) : null}
                </Link>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
