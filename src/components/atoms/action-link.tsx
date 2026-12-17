import { cn } from '@/lib/utils'
import Link from 'next/link'
import type { ReactNode } from 'react'

type ActionLinkProps = {
  /** Accessible name when the visible label repeats across a list. */
  ariaLabel?: string
  children: ReactNode
  className?: string
  external?: boolean
  href: string
  variant?: 'primary' | 'secondary'
}

/**
 * Renders an internal or external link with button styling.
 *
 * @param props - Link destination and presentation.
 * @param props.ariaLabel - Optional accessible name overriding the label.
 * @param props.children - Visible link label.
 * @param props.className - Optional additional classes.
 * @param props.external - Whether to render a plain external anchor.
 * @param props.href - Link destination.
 * @param props.variant - Visual treatment.
 */
export function ActionLink({
  ariaLabel,
  children,
  className,
  external = false,
  href,
  variant = 'primary',
}: ActionLinkProps): React.JSX.Element {
  const styles = cn(
    'inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-cacao focus-visible:ring-offset-2 focus-visible:ring-offset-crema focus-visible:outline-none',
    variant === 'primary'
      ? 'bg-noche text-white hover:bg-chocolate'
      : 'border border-cacao/30 bg-white text-chocolate hover:bg-crema',
    className
  )

  return external ? (
    <a
      aria-label={ariaLabel}
      className={styles}
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      {children}
    </a>
  ) : (
    <Link aria-label={ariaLabel} className={styles} href={href}>
      {children}
    </Link>
  )
}
