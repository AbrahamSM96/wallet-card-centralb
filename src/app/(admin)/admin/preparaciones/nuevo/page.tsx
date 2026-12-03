import { createPreparationAction } from '@/app/(admin)/admin/preparaciones/actions'
import { PreparationFormTemplate } from '@/components/templates/preparation-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { listSupplies } from '@/infrastructure/db/supplies'

/** Renders the new preparation form. */
export default async function NewPreparationPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const supplies = await listSupplies()

  return (
    <PreparationFormTemplate
      action={createPreparationAction}
      rows={[]}
      submitLabel="Crear preparación"
      supplies={supplies}
      title="Nueva preparación"
    />
  )
}
