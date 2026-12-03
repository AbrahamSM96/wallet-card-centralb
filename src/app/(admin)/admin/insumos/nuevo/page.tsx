import { createSupplyAction } from '@/app/(admin)/admin/insumos/actions'
import { SupplyFormTemplate } from '@/components/templates/supply-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'

/** Renders the new supply form. */
export default async function NewSupplyPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  return (
    <SupplyFormTemplate
      action={createSupplyAction}
      history={[]}
      submitLabel="Crear insumo"
      title="Nuevo insumo"
      usageCount={0}
    />
  )
}
