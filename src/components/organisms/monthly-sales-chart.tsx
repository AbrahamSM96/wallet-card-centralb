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
  /** Label of the selected month, the last point of the series. */
  monthLabel: string
  series: MonthlySalesPoint[]
}

/**
 * Formats profit for display, flagging partial months.
 *
 * @param point - Monthly point.
 */
function profitText(point: MonthlySalesPoint): string {
  return `${formatPesos(point.profitCents)}${point.hasIncomplete ? '*' : ''}`
}

/**
 * Renders sales vs profit for the 12 months ending at the selected month.
 *
 * md+ screens get a grouped-bar SVG with the selected month's sales printed
 * on its bars and an expandable table with every value. Phones get an HTML
 * list with bars and values, so nothing depends on hover or on SVG text
 * shrinking with the drawing. Months marked with `*` have orders without
 * cost, so their profit is partial.
 *
 * @param props - Monthly series and the selected month label.
 * @param props.monthLabel - Selected month label, e.g. "diciembre 2026".
 * @param props.series - Months ending at the selected one, oldest first.
 */
export function MonthlySalesChart({
  monthLabel,
  series,
}: MonthlySalesChartProps): React.JSX.Element {
  if (series.every((point) => point.revenueCents === 0)) {
    return (
      <p className="text-cacao">
        Sin ventas en los 12 meses hasta {monthLabel}.
      </p>
    )
  }

  const model = buildChartModel(series)
  const first = series[0]
  const last = series[series.length - 1]
  const rangeLabel =
    first && last
      ? `de ${formatMonthLabel(first.month)} a ${formatMonthLabel(last.month)}`
      : ''
  const selected = model.groups[model.groups.length - 1]
  const maxRevenue = Math.max(1, ...series.map((point) => point.revenueCents))

  return (
    <figure className="space-y-3">
      <svg
        aria-describedby="sales-chart-desc"
        aria-labelledby="sales-chart-title"
        className="hidden h-auto w-full md:block"
        role="img"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
      >
        {/* SVG title/desc get one string child: split text nodes fail hydration. */}
        <title id="sales-chart-title">Ventas y ganancia por mes</title>
        <desc id="sales-chart-desc">{`Barras de ventas y ganancia ${rangeLabel}. Los valores exactos están en "Ver valores".`}</desc>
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
              fontSize={12}
              textAnchor="end"
              x={model.plotLeft - 6}
              y={tick.y + 4}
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
        {model.groups.map((group) => {
          const isSelected = group === selected
          return (
            <g key={group.month}>
              {isSelected ? (
                <rect
                  className="fill-caramelo/10"
                  height={CHART_HEIGHT - 8}
                  rx={6}
                  width={group.revenue.width * 2 + 12}
                  x={group.revenue.x - 6}
                  y={4}
                />
              ) : null}
              <rect
                className="fill-caramelo"
                height={group.revenue.height}
                rx={2}
                width={group.revenue.width}
                x={group.revenue.x}
                y={group.revenue.y}
              >
                <title>{`${formatMonthLabel(group.month)}: ventas ${formatPesos(group.revenue.value)}`}</title>
              </rect>
              <rect
                className={cn(
                  'fill-exito',
                  group.hasIncomplete && 'stroke-chocolate'
                )}
                height={group.profit.height}
                rx={2}
                strokeDasharray={group.hasIncomplete ? '3 2' : undefined}
                width={group.profit.width}
                x={group.profit.x}
                y={group.profit.y}
              >
                <title>{`${formatMonthLabel(group.month)}: ganancia ${formatPesos(group.profit.value)}${group.hasIncomplete ? ' (parcial, hay pedidos sin costo)' : ''}`}</title>
              </rect>
              {isSelected ? (
                <text
                  className="fill-chocolate font-semibold"
                  fontSize={12}
                  textAnchor="middle"
                  x={group.labelX}
                  y={Math.min(group.revenue.y, group.profit.y) - 6}
                >
                  {formatPesos(group.revenue.value)}
                </text>
              ) : null}
              <text
                className={cn('fill-chocolate', isSelected && 'font-semibold')}
                fontSize={12}
                textAnchor="middle"
                x={group.labelX}
                y={CHART_HEIGHT - 24}
              >
                {`${group.label}${group.hasIncomplete ? '*' : ''}`}
              </text>
              {group.year ? (
                <text
                  className="fill-cacao"
                  fontSize={11}
                  textAnchor="middle"
                  x={group.labelX}
                  y={CHART_HEIGHT - 8}
                >
                  {group.year}
                </text>
              ) : null}
            </g>
          )
        })}
      </svg>

      {/* Phones: one row per month, newest first, values always visible. */}
      <ol className="space-y-2 md:hidden">
        {series.toReversed().map((point) => (
          <li
            className={cn(
              'rounded-xl border bg-white p-3 text-sm',
              point.month === last?.month
                ? 'border-caramelo'
                : 'border-cacao/15'
            )}
            key={point.month}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <p className="font-semibold capitalize">
                {formatMonthLabel(point.month)}
              </p>
              <p className="tabular-nums">
                {formatPesos(point.revenueCents)}
                <span className="text-cacao">
                  {' '}
                  · ganancia {profitText(point)}
                </span>
              </p>
            </div>
            <div aria-hidden="true" className="mt-2 space-y-1">
              <div className="h-2 rounded-full bg-crema">
                <div
                  className="h-2 rounded-full bg-caramelo"
                  style={{
                    width: `${(point.revenueCents / maxRevenue) * 100}%`,
                  }}
                />
              </div>
              <div className="h-2 rounded-full bg-crema">
                <div
                  className="h-2 rounded-full bg-exito"
                  style={{
                    width: `${(Math.max(0, point.profitCents) / maxRevenue) * 100}%`,
                  }}
                />
              </div>
            </div>
          </li>
        ))}
      </ol>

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

      <details className="hidden text-sm md:block">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-chocolate underline underline-offset-4">
          Ver valores
        </summary>
        <table className="mt-2 w-full max-w-xl text-left tabular-nums">
          <caption className="sr-only">Ventas y ganancia por mes</caption>
          <thead>
            <tr className="border-b border-cacao/20 text-cacao">
              <th className="py-1 font-semibold" scope="col">
                Mes
              </th>
              <th className="py-1 text-right font-semibold" scope="col">
                Ventas
              </th>
              <th className="py-1 text-right font-semibold" scope="col">
                Ganancia
              </th>
            </tr>
          </thead>
          <tbody>
            {series.map((point) => (
              <tr className="border-b border-cacao/10" key={point.month}>
                <th className="py-1 font-normal capitalize" scope="row">
                  {formatMonthLabel(point.month)}
                </th>
                <td className="py-1 text-right">
                  {formatPesos(point.revenueCents)}
                </td>
                <td className="py-1 text-right">{profitText(point)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
