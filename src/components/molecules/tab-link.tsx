import { cn } from '@/lib/utils'
import Link from 'next/link'
import type { ReactNode } from 'react'

type TabLinkProps = {
  children: ReactNode
  current: boolean
  href: string
}

/**
 * Secondary navigation tab that marks the current view for assistive tech.
 *
 * @param props - Destination, label, and whether it is the current view.
 * @param props.children - Visible label.
 * @param props.current - Whether this tab is open.
 * @param props.href - Destination URL.
 */
export function TabLink({
  children,
  current,
  href,
}: TabLinkProps): React.JSX.Element {
  return (
    <Link
      aria-current={current ? 'page' : undefined}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none',
        current
          ? 'border-noche bg-noche text-white'
          : 'border-cacao/25 bg-white text-chocolate hover:border-caramelo/60 hover:bg-crema'
      )}
      href={href}
    >
      {children}
    </Link>
  )
}
