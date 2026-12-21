import { MoneyStatCard } from '@/components/molecules/money-stat-card'
import type { SalesSummary } from '@/domain/reports/sales'
import { formatPesos } from '@/lib/money'
import Link from 'next/link'

type SalesSummaryGroupProps = {
  /** Shown instead of the cards when the period has no orders. */
  emptyMessage: string
  /** Where the orders missing cost are listed, when on this page. */
  incompleteHref?: string
  summary: SalesSummary
  title: string
}

/** How much of the period's profit is known. */
type CostCoverage = 'complete' | 'none' | 'partial'

/**
 * Tells whether every, some or no order of the period has a known cost.
 *
 * @param summary - Sales summary.
 */
function costCoverage(summary: SalesSummary): CostCoverage {
  if (summary.incompleteCount === 0) return 'complete'
  return summary.incompleteCount === summary.orderCount ? 'none' : 'partial'
}

/**
 * Builds the supporting line under profit: margin and what is left to cost.
 *
 * Margin is over the revenue of orders with complete cost only.
 *
 * @param summary - Sales summary.
 */
function profitHint(summary: SalesSummary): string | undefined {
  const parts: string[] = []
  const completeRevenue = summary.revenueCents - summary.incompleteRevenueCents
  if (completeRevenue > 0) {
    parts.push(
      `Margen ${Math.round((summary.profitCents / completeRevenue) * 100)}%`
    )
  }
  if (summary.incompleteCount > 0) {
    parts.push(`falta costear ${formatPesos(summary.incompleteRevenueCents)}`)
  }
  if (parts.length === 0) return undefined
  const text = parts.join(' · ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/**
 * Renders one period's sales: profit leads, the rest support it.
 *
 * Profit and cost never show a made-up $0: with no known cost they read
 * "Sin datos", and with some orders missing cost they are labelled partial.
 *
 * @param props - Period title and its summary.
 * @param props.emptyMessage - Text for a period without orders.
 * @param props.incompleteHref - Link to the orders missing cost.
 * @param props.summary - Sales summary of the period.
 * @param props.title - Period title.
 */
export function SalesSummaryGroup({
  emptyMessage,
  incompleteHref,
  summary,
  title,
}: SalesSummaryGroupProps): React.JSX.Element {
  // An empty period is not a result: one line beats five "$0" cards.
  if (summary.orderCount === 0) {
    return (
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="rounded-[20px] border border-cacao/20 bg-white p-4 text-cacao">
          {emptyMessage}
        </p>
      </section>
    )
  }

  const coverage = costCoverage(summary)
  const suffix = coverage === 'partial' ? ' (parcial)' : ''
  const costedRevenue = summary.revenueCents - summary.incompleteRevenueCents

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <MoneyStatCard
          className="col-span-2"
          emphasis
          hint={profitHint(summary)}
          label={`Ganancia${suffix}`}
          value={
            coverage === 'none' ? 'Sin datos' : formatPesos(summary.profitCents)
          }
        />
        <MoneyStatCard
          label="Ventas"
          value={formatPesos(summary.revenueCents)}
        />
        <MoneyStatCard
          // Partial cost only covers costed orders; say which sales it is
          // against, so sales minus cost does not look like a wrong profit.
          hint={
            coverage === 'partial'
              ? `De ${formatPesos(costedRevenue)} en ventas costeadas`
              : undefined
          }
          label={`Costo${suffix}`}
          value={
            coverage === 'none' ? 'Sin datos' : formatPesos(summary.costCents)
          }
        />
        <MoneyStatCard label="Pedidos" value={String(summary.orderCount)} />
        <MoneyStatCard
          label="Ticket promedio"
          value={formatPesos(summary.avgTicketCents)}
        />
      </div>
      {incompleteHref && summary.incompleteCount > 0 ? (
        <Link
          className="inline-flex min-h-11 items-center gap-1 rounded-xl px-1 font-semibold text-chocolate underline underline-offset-4 hover:text-cacao focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
          href={incompleteHref}
        >
          {summary.incompleteCount === 1
            ? 'Costear 1 pedido'
            : `Costear ${summary.incompleteCount} pedidos`}
          <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </section>
  )
}
