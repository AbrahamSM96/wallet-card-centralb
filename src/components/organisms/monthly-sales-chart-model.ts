import type { MonthlySalesPoint } from '../../domain/reports/sales'
import { formatMonthShort } from '../../lib/order-dates'

// Drawn for the md+ breakpoint, where 1 SVG unit is roughly 1 CSS px, so
// fontSize 12 renders near 12px. Phones get an HTML list instead.
export const CHART_WIDTH = 720
export const CHART_HEIGHT = 260

const PLOT_LEFT = 56
const PLOT_RIGHT = CHART_WIDTH - 8
// Room above the bars for the selected month's value labels.
const PLOT_TOP = 28
const PLOT_BOTTOM = CHART_HEIGHT - 44
const BAR_GAP = 2

export type ChartBar = {
  height: number
  value: number
  width: number
  x: number
  y: number
}

export type ChartGroup = {
  hasIncomplete: boolean
  label: string
  labelX: number
  month: string
  /** Year under the month label, on the first month and on each January. */
  year: string | null
  profit: ChartBar
  revenue: ChartBar
}

export type ChartTick = { label: string; y: number }

export type ChartModel = {
  groups: ChartGroup[]
  plotLeft: number
  plotRight: number
  ticks: ChartTick[]
  zeroY: number
}

/**
 * Formats cents as a compact axis label, e.g. "$12k".
 *
 * @param cents - Amount in integer cents.
 */
export function formatAxisPesos(cents: number): string {
  const pesos = cents / 100
  const sign = pesos < 0 ? '-' : ''
  const abs = Math.abs(pesos)
  if (abs < 1000) return `${sign}$${abs}`
  const thousands = abs / 1000
  const text = Number.isInteger(thousands)
    ? String(thousands)
    : thousands.toFixed(1)
  return `${sign}$${text}k`
}

/**
 * Picks a 1/2/5 x 10^n step so the axis has at most four intervals.
 *
 * @param span - Largest absolute value to cover, in cents.
 */
export function niceStep(span: number): number {
  const rough = Math.max(span, 100) / 4
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const candidate = [1, 2, 5, 10]
    .map((factor) => factor * magnitude)
    .find((step) => step >= rough)
  return candidate ?? magnitude * 10
}

/**
 * Lays out grouped bars (sales vs profit) in SVG coordinates.
 *
 * Profit can be negative, so the baseline sits at zero inside the domain.
 *
 * @param series - Monthly points, oldest first.
 */
export function buildChartModel(series: MonthlySalesPoint[]): ChartModel {
  const values = series.flatMap((point) => [
    point.revenueCents,
    point.profitCents,
  ])
  const step = niceStep(Math.max(0, ...values.map((value) => Math.abs(value))))
  const domainMax = Math.max(
    step,
    Math.ceil(Math.max(0, ...values) / step) * step
  )
  const domainMin = Math.min(
    0,
    Math.floor(Math.min(0, ...values) / step) * step
  )
  const span = domainMax - domainMin
  const plotHeight = PLOT_BOTTOM - PLOT_TOP
  /**
   * Maps a value in cents to a vertical SVG coordinate.
   *
   * @param value - Amount in cents.
   */
  const toY = (value: number): number =>
    PLOT_TOP + ((domainMax - value) / span) * plotHeight
  const zeroY = toY(0)
  const groupWidth = (PLOT_RIGHT - PLOT_LEFT) / Math.max(series.length, 1)
  const barWidth = (groupWidth - 16) / 2

  /**
   * Builds one bar rectangle from its value.
   *
   * @param value - Amount in cents.
   * @param x - Left edge.
   */
  const bar = (value: number, x: number): ChartBar => {
    const y = toY(value)
    return {
      height: Math.abs(zeroY - y),
      value,
      width: barWidth,
      x,
      y: Math.min(y, zeroY),
    }
  }

  const groups = series.map((point, index): ChartGroup => {
    const start = PLOT_LEFT + index * groupWidth + 8
    return {
      hasIncomplete: point.hasIncomplete,
      label: formatMonthShort(point.month),
      labelX: PLOT_LEFT + index * groupWidth + groupWidth / 2,
      month: point.month,
      profit: bar(point.profitCents, start + barWidth + BAR_GAP / 2),
      revenue: bar(point.revenueCents, start - BAR_GAP / 2),
      year:
        index === 0 || point.month.endsWith('-01')
          ? point.month.slice(0, 4)
          : null,
    }
  })

  const ticks: ChartTick[] = []
  for (let value = domainMin; value <= domainMax; value += step) {
    ticks.push({ label: formatAxisPesos(value), y: toY(value) })
  }

  return { groups, plotLeft: PLOT_LEFT, plotRight: PLOT_RIGHT, ticks, zeroY }
}
