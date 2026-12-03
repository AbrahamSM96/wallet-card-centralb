import type { SupplyPriceHistoryEntry } from '@/domain/costing/types'
import { formatPesos } from '@/lib/money'

type PriceHistoryProps = {
  history: SupplyPriceHistoryEntry[]
}

/**
 * Renders every recorded purchase presentation for one supply.
 *
 * @param props - History rows.
 * @param props.history - Purchase presentations in reverse chronological order.
 */
export function PriceHistory({
  history,
}: PriceHistoryProps): React.JSX.Element {
  return (
    <section className="rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-7">
      <h2 className="text-lg font-semibold">Historial de precios</h2>
      {history.length === 0 ? (
        <p className="mt-2 text-sm text-cacao">Todavía no hay registros.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="border-b border-cacao/20 text-cacao">
              <tr>
                <th className="pb-2 font-medium">Fecha</th>
                <th className="pb-2 font-medium">Presentación</th>
                <th className="pb-2 text-right font-medium">Precio</th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => (
                <tr
                  className="border-b border-cacao/10 last:border-0"
                  key={entry.id}
                >
                  <td className="py-2">
                    {entry.recordedAt.toLocaleDateString('es-MX', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td className="py-2">
                    {entry.purchaseQuantity} {entry.purchaseUnit}
                  </td>
                  <td className="py-2 text-right font-semibold">
                    {formatPesos(entry.purchasePriceCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
