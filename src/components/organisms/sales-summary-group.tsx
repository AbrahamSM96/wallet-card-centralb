import { MoneyStatCard } from '@/components/molecules/money-stat-card'
import type { SalesSummary } from '@/domain/reports/sales'
import { formatPesos } from '@/lib/money'

type SalesSummaryGroupProps = {
  summary: SalesSummary
  title: string
}

/**
 * Computes profit margin over the revenue of orders with complete cost.
 *
 * @param summary - Sales summary.
 */
function marginLabel(summary: SalesSummary): string | undefined {
  const completeRevenue = summary.revenueCents - summary.incompleteRevenueCents
  if (completeRevenue <= 0) return undefined
  const margin = Math.round((summary.profitCents / completeRevenue) * 100)
  return `Margen ${margin}%`
}

/**
 * Renders a titled group of sales metric cards for one period.
 *
 * @param props - Period title and its summary.
 * @param props.summary - Sales summary of the period.
 * @param props.title - Period title.
 */
export function SalesSummaryGroup({
  summary,
  title,
}: SalesSummaryGroupProps): React.JSX.Element {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold capitalize">{title}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <MoneyStatCard
          label="Ventas"
          value={formatPesos(summary.revenueCents)}
        />
        <MoneyStatCard label="Costo" value={formatPesos(summary.costCents)} />
        <MoneyStatCard
          hint={marginLabel(summary)}
          label="Ganancia"
          value={formatPesos(summary.profitCents)}
        />
        <MoneyStatCard label="Pedidos" value={String(summary.orderCount)} />
        <MoneyStatCard
          label="Ticket promedio"
          value={formatPesos(summary.avgTicketCents)}
        />
      </div>
      {summary.incompleteCount > 0 ? (
        <p className="text-sm text-chocolate">
          {summary.incompleteCount === 1
            ? '1 pedido sin costo'
            : `${summary.incompleteCount} pedidos sin costo`}{' '}
          — ganancia incompleta ({formatPesos(summary.incompleteRevenueCents)}{' '}
          en ventas sin costear).
        </p>
      ) : null}
    </section>
  )
}
