import { updatePreparationAction } from '@/app/(admin)/admin/preparaciones/actions'
import { PreparationFormTemplate } from '@/components/templates/preparation-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getPreparationWithItems } from '@/infrastructure/db/preparations'
import { listSupplies } from '@/infrastructure/db/supplies'
import { notFound } from 'next/navigation'
import { z } from 'zod'

type EditPreparationPageProps = {
  params: Promise<{ id: string }>
}

/**
 * Renders the edit form for one preparation.
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted preparation identifier.
 */
export default async function EditPreparationPage({
  params,
}: EditPreparationPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const { id } = await params
  const parsedId = z.uuid().safeParse(id)
  if (!parsedId.success) notFound()

  const [preparation, supplies] = await Promise.all([
    getPreparationWithItems(parsedId.data),
    listSupplies(),
  ])
  if (!preparation) notFound()

  return (
    <PreparationFormTemplate
      action={updatePreparationAction}
      preparation={preparation}
      rows={preparation.items}
      submitLabel="Guardar preparación"
      supplies={supplies}
      title="Editar preparación"
    />
  )
}
