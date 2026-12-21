import { MoneyStatCard } from '@/components/molecules/money-stat-card'
import type { SalesSummary } from '@/domain/reports/sales'
import { formatPesos } from '@/lib/money'

type SalesSummaryGroupProps = {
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
    const orders =
      summary.incompleteCount === 1
        ? '1 pedido'
        : `${summary.incompleteCount} pedidos`
    parts.push(
      `falta costear ${formatPesos(summary.incompleteRevenueCents)} (${orders})`
    )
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
 * @param props.summary - Sales summary of the period.
 * @param props.title - Period title.
 */
export function SalesSummaryGroup({
  summary,
  title,
}: SalesSummaryGroupProps): React.JSX.Element {
  const coverage = costCoverage(summary)
  const suffix = coverage === 'partial' ? ' (parcial)' : ''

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
    </section>
  )
}
