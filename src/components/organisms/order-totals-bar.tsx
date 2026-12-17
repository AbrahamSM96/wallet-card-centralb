import type { OrderTotals } from '@/domain/orders/types'
import { formatPesos } from '@/lib/money'

type OrderTotalsBarProps = {
  /** Id of the full summary the bar links to. */
  summaryId: string
  totals: OrderTotals
}

/**
 * Compact total pinned to the bottom of narrow screens, so the order total
 * stays visible while products and discounts are edited further down.
 *
 * @param props - Totals in cents and the full summary anchor.
 * @param props.summaryId - Id of the full summary section.
 * @param props.totals - Totals computed by the domain.
 */
export function OrderTotalsBar({
  summaryId,
  totals,
}: OrderTotalsBarProps): React.JSX.Element {
  const balanceLabel = totals.pendingCents < 0 ? 'Saldo a favor' : 'Por cobrar'

  return (
    <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-3 border-t border-cacao/15 bg-crema/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:-mx-6 sm:px-6 lg:hidden">
      <p className="min-w-0 leading-tight">
        <span className="block text-xs text-cacao">Total</span>
        <span className="text-lg font-semibold tabular-nums">
          {formatPesos(totals.totalCents)}
        </span>
        <span className="ml-2 text-xs text-cacao tabular-nums">
          {balanceLabel} {formatPesos(Math.abs(totals.pendingCents))}
        </span>
      </p>
      <a
        className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-sm font-semibold text-chocolate underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
        href={`#${summaryId}`}
      >
        Ver resumen
      </a>
    </div>
  )
}
