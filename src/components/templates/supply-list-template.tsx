import { ActionLink } from '@/components/atoms/action-link'
import { PageHeader } from '@/components/molecules/page-header'
import {
  SupplyList,
  type SupplyListItem,
} from '@/components/organisms/supply-list'

type SupplyListTemplateProps = {
  items: SupplyListItem[]
  totalCount: number
}

/**
 * Composes the supply list and its explanatory note.
 *
 * @param props - Prepared supply cards.
 * @param props.items - Supplies with unit cost and usage.
 * @param props.totalCount - Total supplies before grouping.
 */
export function SupplyListTemplate({
  items,
  totalCount,
}: SupplyListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink href="/admin/insumos/nuevo">Nuevo insumo</ActionLink>
        }
        description={`${totalCount} insumos capturados. Los costos unitarios alimentan las preparaciones y recetas.`}
        eyebrow="Costos"
        title="Insumos"
      />
      <div className="rounded-2xl border border-cacao/20 bg-white p-4 text-sm text-cacao">
        Captura cada insumo como lo compras. El sistema convierte kilogramos a
        gramos, litros a mililitros y calcula el costo por unidad base.
      </div>
      <SupplyList items={items} />
    </div>
  )
}
