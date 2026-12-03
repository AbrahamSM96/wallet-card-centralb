import { ActionLink } from '@/components/atoms/action-link'
import { PageHeader } from '@/components/molecules/page-header'
import {
  PreparationList,
  type PreparationListItem,
} from '@/components/organisms/preparation-list'

type PreparationListTemplateProps = {
  items: PreparationListItem[]
  totalCount: number
}

/**
 * Composes the preparation list and its explanatory note.
 *
 * @param props - Prepared preparation cards.
 * @param props.items - Preparations with calculated costs.
 * @param props.totalCount - Total preparations.
 */
export function PreparationListTemplate({
  items,
  totalCount,
}: PreparationListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink href="/admin/preparaciones/nuevo">
            Nueva preparación
          </ActionLink>
        }
        description={`${totalCount} preparaciones reutilizables. El costo se recalcula cada vez que cambia un insumo.`}
        eyebrow="Costos"
        title="Preparaciones"
      />
      <div className="rounded-2xl border border-cacao/20 bg-white p-4 text-sm text-cacao">
        Una preparación solo contiene insumos. La merma y el rendimiento se
        aplican al costo total antes de usarla en una receta.
      </div>
      <PreparationList items={items} />
    </div>
  )
}
