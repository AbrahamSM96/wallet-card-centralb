import { MonthSelector } from '@/components/molecules/month-selector'
import { PageHeader } from '@/components/molecules/page-header'
import { IncompleteOrdersList } from '@/components/organisms/incomplete-orders-list'
import { MonthlySalesChart } from '@/components/organisms/monthly-sales-chart'
import { SalesSummaryGroup } from '@/components/organisms/sales-summary-group'
import { TopProductsList } from '@/components/organisms/top-products-list'
import type { SalesReport } from '@/domain/reports/sales-report'
import { addMonths, formatMonthLabel, formatWeekRange } from '@/lib/order-dates'

type SalesReportTemplateProps = {
  /** Current month key (YYYY-MM); the selector cannot go past it. */
  currentMonth: string
  report: SalesReport
}

/**
 * Composes the sales report page.
 *
 * @param props - Report data and the current month.
 * @param props.currentMonth - Current month key (YYYY-MM).
 * @param props.report - Sales report for the selected month.
 */
export function SalesReportTemplate({
  currentMonth,
  report,
}: SalesReportTemplateProps): React.JSX.Element {
  const monthLabel = formatMonthLabel(report.month)
  const nextMonth =
    report.month < currentMonth ? addMonths(report.month, 1) : null

  return (
    <div className="space-y-8">
      <PageHeader
        description="Ventas y ganancia de pedidos confirmados y entregados, por fecha de entrega."
        eyebrow="Ventas"
        title="Reportes"
      />
      {/* The week is always the current one, so it sits above the month
          selector, which only drives the sections below it. */}
      <SalesSummaryGroup
        emptyMessage="Aún no hay entregas confirmadas esta semana."
        summary={report.weekSummary}
        title={`Esta semana (${formatWeekRange(report.weekRange.from, report.weekRange.to)})`}
      />
      <div className="space-y-6 border-t border-cacao/20 pt-6">
        <MonthSelector
          label={monthLabel}
          month={report.month}
          nextMonth={nextMonth}
          previousMonth={addMonths(report.month, -1)}
          todayMonth={currentMonth}
        />
        <SalesSummaryGroup
          emptyMessage={`Sin pedidos confirmados o entregados en ${monthLabel}.`}
          incompleteHref="#por-costear"
          summary={report.monthSummary}
          title={`Resumen de ${monthLabel}`}
        />
        {/* Right under the summary it explains: the action to complete it. */}
        {report.incompleteOrders.length > 0 ? (
          <section className="scroll-mt-6 space-y-3" id="por-costear">
            <h2 className="text-lg font-semibold">
              Pedidos con ganancia incompleta
            </h2>
            <IncompleteOrdersList orders={report.incompleteOrders} />
          </section>
        ) : null}
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">12 meses hasta {monthLabel}</h2>
          <MonthlySalesChart
            monthLabel={monthLabel}
            series={report.monthlySeries}
          />
        </section>
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">
            Top 5 productos del mes (por ingresos)
          </h2>
          <TopProductsList products={report.topProducts} />
        </section>
      </div>
    </div>
  )
}
