import { cn } from '@/lib/utils'
import Link from 'next/link'

type MonthSelectorProps = {
  /** Page the links point to; defaults to the sales report. */
  basePath?: string
  label: string
  /** Next month key, or null when the selected month is the current one. */
  nextMonth: string | null
  previousMonth: string
  /** Current month key; a "Hoy" link shows while another month is open. */
  todayMonth?: string
  /** Selected month key, compared with `todayMonth`. */
  month?: string
  /** Accessible name of the navigation; defaults to the report wording. */
  navLabel?: string
}

const LINK_CLASSES =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-cacao/25 bg-white px-3 text-sm font-semibold text-chocolate transition-colors hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none'

/**
 * Renders previous/next links around the selected month label.
 *
 * @param props - Month label and neighbouring month keys.
 * @param props.basePath - Page the links point to.
 * @param props.label - Selected month label, e.g. "diciembre 2026".
 * @param props.navLabel - Accessible name of the navigation.
 * @param props.nextMonth - Next month key, or null at the current month.
 * @param props.previousMonth - Previous month key.
 * @param props.todayMonth - Current month key, for the "Hoy" link.
 * @param props.month - Selected month key.
 */
export function MonthSelector({
  basePath = '/admin/reportes',
  label,
  month,
  navLabel = 'Mes del reporte',
  nextMonth,
  previousMonth,
  todayMonth,
}: MonthSelectorProps): React.JSX.Element {
  return (
    <nav
      aria-label={navLabel}
      className="flex items-center justify-between gap-2 sm:justify-start"
    >
      <Link
        aria-label="Mes anterior"
        className={LINK_CLASSES}
        href={`${basePath}?mes=${previousMonth}`}
      >
        <span aria-hidden="true">←</span>
      </Link>
      <p
        aria-live="polite"
        className="min-w-0 flex-1 text-center text-base font-semibold text-chocolate capitalize sm:min-w-44 sm:flex-none"
      >
        {label}
      </p>
      {nextMonth ? (
        <Link
          aria-label="Mes siguiente"
          className={LINK_CLASSES}
          href={`${basePath}?mes=${nextMonth}`}
        >
          <span aria-hidden="true">→</span>
        </Link>
      ) : (
        <span
          aria-disabled="true"
          aria-label="Mes siguiente no disponible"
          className={cn(LINK_CLASSES, 'cursor-not-allowed opacity-40')}
        >
          <span aria-hidden="true">→</span>
        </span>
      )}
      {todayMonth && month && month !== todayMonth ? (
        <Link className={LINK_CLASSES} href={`${basePath}?mes=${todayMonth}`}>
          Hoy
        </Link>
      ) : null}
    </nav>
  )
}
