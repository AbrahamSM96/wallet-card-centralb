import { SalesReportTemplate } from '@/components/templates/sales-report-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getSalesReport } from '@/infrastructure/db/sales-report'
import { mexicoCityToday, parseMonthParam } from '@/lib/order-dates'

type ReportsPageProps = {
  searchParams: Promise<{ mes?: string | string[] }>
}

/**
 * Renders the sales report for the month chosen in `?mes=YYYY-MM`.
 *
 * @param props - Page props.
 * @param props.searchParams - Query string, resolved asynchronously.
 */
export default async function ReportsPage({
  searchParams,
}: ReportsPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const { mes } = await searchParams
  const today = mexicoCityToday()
  const month = parseMonthParam(Array.isArray(mes) ? mes[0] : mes, today)
  const report = await getSalesReport({ month, today })
  return (
    <SalesReportTemplate currentMonth={today.slice(0, 7)} report={report} />
  )
}
