import { Badge } from '@/components/atoms/badge'
import { formatPesos, formatPesosPrecise } from '@/lib/money'

type CostSummaryProps = {
  costCents: number | null
  incomplete?: boolean
  incompleteLabel?: string
  lowMargin?: boolean
  margin?: number | null
  minMarginPercent?: number
  profitCents?: number | null
  unitCostCents?: number | null
  unitLabel?: string
}

/**
 * Renders a compact cost breakdown for preparations and product recipes.
 *
 * @param props - Cost, margin, and optional yield-unit values.
 * @param props.costCents - Effective total cost in cents.
 * @param props.incomplete - Whether a row has no usable cost.
 * @param props.incompleteLabel - Badge text for incomplete costs.
 * @param props.lowMargin - Whether the margin is below the configured minimum.
 * @param props.margin - Gross margin percentage.
 * @param props.minMarginPercent - Configured minimum margin.
 * @param props.profitCents - Profit in cents.
 * @param props.unitCostCents - Cost per yield unit in cents.
 * @param props.unitLabel - Yield unit description.
 */
export function CostSummary({
  costCents,
  incomplete = false,
  incompleteLabel = 'Receta incompleta',
  lowMargin = false,
  margin,
  minMarginPercent,
  profitCents,
  unitCostCents,
  unitLabel,
}: CostSummaryProps): React.JSX.Element {
  return (
    <div className="grid gap-3 rounded-2xl border border-cacao/20 bg-crema/60 p-4 sm:grid-cols-2">
      <div>
        <p className="text-sm text-cacao">Costo total</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="text-xl font-semibold">
            {costCents === null ? 'Sin costo' : formatPesosPrecise(costCents)}
          </p>
          {incomplete ? <Badge tone="red">{incompleteLabel}</Badge> : null}
        </div>
      </div>
      {unitCostCents !== undefined && unitCostCents !== null ? (
        <div>
          <p className="text-sm text-cacao">Costo por unidad</p>
          <p className="mt-1 text-xl font-semibold">
            {formatPesosPrecise(unitCostCents)}
            {unitLabel ? ` / ${unitLabel}` : ''}
          </p>
        </div>
      ) : null}
      {profitCents !== undefined && profitCents !== null ? (
        <div>
          <p className="text-sm text-cacao">Ganancia</p>
          <p className="mt-1 text-xl font-semibold">
            {formatPesos(profitCents)}
          </p>
        </div>
      ) : null}
      {margin !== undefined ? (
        <div>
          <p className="text-sm text-cacao">Margen</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <p className="text-xl font-semibold">
              {margin === null ? '—' : `${margin}%`}
            </p>
            {lowMargin ? (
              <Badge tone="red">
                Margen bajo
                {minMarginPercent === undefined
                  ? ''
                  : ` (mín. ${minMarginPercent}%)`}
              </Badge>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
