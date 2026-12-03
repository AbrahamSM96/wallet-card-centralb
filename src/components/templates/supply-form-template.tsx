import { PageHeader } from '@/components/molecules/page-header'
import { PriceHistory } from '@/components/molecules/price-history'
import type { SupplyFormAction } from '@/components/organisms/supply-form'
import { SupplyForm } from '@/components/organisms/supply-form'
import type { Supply, SupplyPriceHistoryEntry } from '@/domain/costing/types'

type SupplyFormTemplateProps = {
  action: SupplyFormAction
  history: SupplyPriceHistoryEntry[]
  supply?: Supply
  submitLabel: string
  title: string
  usageCount: number
}

/**
 * Composes the supply create or edit page and its price history.
 *
 * @param props - Form action, optional supply, and history.
 * @param props.action - Authenticated supply mutation.
 * @param props.history - Recorded purchase presentations.
 * @param props.supply - Existing supply when editing.
 * @param props.submitLabel - Submit button label.
 * @param props.title - Page heading.
 * @param props.usageCount - Direct usage count for the supply.
 */
export function SupplyFormTemplate({
  action,
  history,
  submitLabel,
  supply,
  title,
  usageCount,
}: SupplyFormTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description={
          supply
            ? `Este insumo se usa en ${usageCount} ${usageCount === 1 ? 'preparación o receta' : 'preparaciones o recetas'}.`
            : 'Captura la presentación exacta en la que compras el insumo.'
        }
        eyebrow="Costos"
        title={title}
      />
      <SupplyForm action={action} submitLabel={submitLabel} supply={supply} />
      {supply ? <PriceHistory history={history} /> : null}
    </div>
  )
}
