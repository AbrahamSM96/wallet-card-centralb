import {
  buildChartModel,
  CHART_HEIGHT,
  CHART_WIDTH,
} from '@/components/organisms/monthly-sales-chart-model'
import type { MonthlySalesPoint } from '@/domain/reports/sales'
import { formatPesos } from '@/lib/money'
import { formatMonthLabel } from '@/lib/order-dates'
import { cn } from '@/lib/utils'

type MonthlySalesChartProps = {
  series: MonthlySalesPoint[]
}

/**
 * Renders grouped bars (sales vs profit) per month as a responsive SVG.
 *
 * The chart is described by title/desc and mirrored in a visually hidden
 * table; each bar also carries a native tooltip. Months marked with `*` have
 * orders without cost, so their profit is partial.
 *
 * @param props - Monthly series.
 * @param props.series - Last months, oldest first.
 */
export function MonthlySalesChart({
  series,
}: MonthlySalesChartProps): React.JSX.Element {
  if (series.every((point) => point.revenueCents === 0)) {
    return <p className="text-cacao">Sin ventas en los últimos 12 meses.</p>
  }

  const model = buildChartModel(series)
  const first = series[0]
  const last = series[series.length - 1]
  const rangeLabel =
    first && last
      ? `de ${formatMonthLabel(first.month)} a ${formatMonthLabel(last.month)}`
      : ''

  return (
    <figure className="space-y-3">
      <svg
        aria-describedby="sales-chart-desc"
        aria-labelledby="sales-chart-title"
        className="h-auto w-full max-w-3xl"
        role="img"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      >
        <title id="sales-chart-title">Ventas y ganancia por mes</title>
        <desc id="sales-chart-desc">
          Barras de ventas y ganancia {rangeLabel}. Los valores exactos están en
          la tabla siguiente.
        </desc>
        {model.ticks.map((tick) => (
          <g key={tick.label + tick.y}>
            <line
              className="stroke-cacao/20"
              strokeWidth={1}
              x1={model.plotLeft}
              x2={model.plotRight}
              y1={tick.y}
              y2={tick.y}
            />
            <text
              className="fill-cacao"
              fontSize={10}
              textAnchor="end"
              x={model.plotLeft - 4}
              y={tick.y + 3}
            >
              {tick.label}
            </text>
          </g>
        ))}
        <line
          className="stroke-chocolate"
          strokeWidth={1}
          x1={model.plotLeft}
          x2={model.plotRight}
          y1={model.zeroY}
          y2={model.zeroY}
        />
        {model.groups.map((group) => (
          <g key={group.month}>
            <rect
              className="fill-caramelo"
              height={group.revenue.height}
              rx={1.5}
              width={group.revenue.width}
              x={group.revenue.x}
              y={group.revenue.y}
            >
              <title>
                {formatMonthLabel(group.month)}: ventas{' '}
                {formatPesos(group.revenue.value)}
              </title>
            </rect>
            <rect
              className={cn(
                'fill-exito',
                group.hasIncomplete && 'stroke-chocolate'
              )}
              height={group.profit.height}
              rx={1.5}
              strokeDasharray={group.hasIncomplete ? '2 1.5' : undefined}
              width={group.profit.width}
              x={group.profit.x}
              y={group.profit.y}
            >
              <title>
                {formatMonthLabel(group.month)}: ganancia{' '}
                {formatPesos(group.profit.value)}
                {group.hasIncomplete ? ' (parcial, hay pedidos sin costo)' : ''}
              </title>
            </rect>
            <text
              className="fill-chocolate"
              fontSize={10}
              textAnchor="middle"
              x={group.labelX}
              y={CHART_HEIGHT - 12}
            >
              {group.label}
              {group.hasIncomplete ? '*' : ''}
            </text>
          </g>
        ))}
      </svg>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-chocolate">
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-sm bg-caramelo"
          />
          Ventas
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-sm bg-exito"
          />
          Ganancia
        </li>
        <li>* Ganancia parcial: hay pedidos sin costo</li>
      </ul>
      <table className="sr-only">
        <caption>Ventas y ganancia por mes</caption>
        <thead>
          <tr>
            <th scope="col">Mes</th>
            <th scope="col">Ventas</th>
            <th scope="col">Ganancia</th>
            <th scope="col">Ganancia parcial</th>
          </tr>
        </thead>
        <tbody>
          {series.map((point) => (
            <tr key={point.month}>
              <th scope="row">{formatMonthLabel(point.month)}</th>
              <td>{formatPesos(point.revenueCents)}</td>
              <td>{formatPesos(point.profitCents)}</td>
              <td>{point.hasIncomplete ? 'Sí' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
