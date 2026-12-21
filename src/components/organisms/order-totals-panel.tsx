import { Badge } from '@/components/atoms/badge'
import type { OrderTotals } from '@/domain/orders/types'
import { formatPesos } from '@/lib/money'

type OrderTotalsPanelProps = {
  totals: OrderTotals
}

/**
 * Shows subtotal, shipping, discount, total, cost, profit, and balance of an order. Profit stays
 * "incomplete" whenever a line has no cost, never a made-up number.
 *
 * @param props - Totals in cents.
 * @param props.totals - Totals computed by the domain.
 */
export function OrderTotalsPanel({
  totals,
}: OrderTotalsPanelProps): React.JSX.Element {
  const balanceLabel = totals.pendingCents < 0 ? 'Saldo a favor' : 'Por cobrar'
  const rows = [
    { label: 'Subtotal', value: formatPesos(totals.subtotalCents) },
    ...(totals.shippingChargedCents > 0
      ? [{ label: 'Envío', value: formatPesos(totals.shippingChargedCents) }]
      : []),
    ...(totals.discountCents > 0
      ? [{ label: 'Descuento', value: `−${formatPesos(totals.discountCents)}` }]
      : []),
    { label: 'Total', strong: true, value: formatPesos(totals.totalCents) },
    {
      label: 'Costo',
      value:
        totals.costCents === null
          ? 'Incompleto'
          : formatPesos(totals.costCents),
    },
    { label: 'Pagado', value: formatPesos(totals.paidCents) },
    {
      label: balanceLabel,
      value: formatPesos(Math.abs(totals.pendingCents)),
    },
  ]

  return (
    <section
      aria-labelledby="order-totals-title"
      className="space-y-4 rounded-[24px] border border-cacao/20 bg-white p-5"
    >
      <h2 className="font-semibold" id="order-totals-title">
        Resumen
      </h2>
      <dl className="space-y-2 text-sm">
        {rows.map((row) => (
          <div className="flex justify-between gap-3" key={row.label}>
            <dt className="text-cacao">{row.label}</dt>
            <dd
              className={`text-right tabular-nums ${row.strong === true ? 'text-lg font-semibold' : 'font-medium'}`}
            >
              {row.value}
            </dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 border-t border-cacao/15 pt-3">
          <dt className="text-cacao">Ganancia</dt>
          <dd className="text-right">
            {totals.profitCents === null ? (
              <Badge tone="amber">Incompleta: falta costo</Badge>
            ) : (
              <span className="text-lg font-semibold tabular-nums">
                {formatPesos(totals.profitCents)}
              </span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}
