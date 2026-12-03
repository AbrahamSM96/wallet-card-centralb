import { PageHeader } from '@/components/molecules/page-header'
import type { PreparationFormAction } from '@/components/organisms/preparation-form'
import { PreparationForm } from '@/components/organisms/preparation-form'
import type { Preparation, Supply } from '@/domain/costing/types'

type PreparationFormTemplateProps = {
  action: PreparationFormAction
  preparation?: Preparation
  rows: Array<{ quantity: number; supplyId: string }>
  submitLabel: string
  supplies: Supply[]
  title: string
}

/**
 * Composes the preparation create or edit page.
 *
 * @param props - Form action, existing preparation, and available supplies.
 * @param props.action - Authenticated preparation mutation.
 * @param props.preparation - Existing preparation when editing.
 * @param props.rows - Existing supply rows.
 * @param props.submitLabel - Submit button label.
 * @param props.supplies - Supplies available for the rows.
 * @param props.title - Page heading.
 */
export function PreparationFormTemplate({
  action,
  preparation,
  rows,
  submitLabel,
  supplies,
  title,
}: PreparationFormTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="El rendimiento y la merma convierten el costo de los insumos en un costo por unidad reutilizable."
        eyebrow="Costos"
        title={title}
      />
      <PreparationForm
        action={action}
        preparation={preparation}
        rows={rows}
        submitLabel={submitLabel}
        supplies={supplies}
      />
    </div>
  )
}
