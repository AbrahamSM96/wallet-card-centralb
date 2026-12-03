import { updateSupplyAction } from '@/app/(admin)/admin/insumos/actions'
import { SupplyFormTemplate } from '@/components/templates/supply-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  countSupplyUsage,
  getSupplyById,
  listSupplyPriceHistory,
} from '@/infrastructure/db/supplies'
import { notFound } from 'next/navigation'
import { z } from 'zod'

type EditSupplyPageProps = {
  params: Promise<{ id: string }>
}

/**
 * Renders the edit form and price history for one supply.
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted supply identifier.
 */
export default async function EditSupplyPage({
  params,
}: EditSupplyPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const { id } = await params
  const parsedId = z.uuid().safeParse(id)
  if (!parsedId.success) notFound()

  const supply = await getSupplyById(parsedId.data)
  if (!supply) notFound()

  const [history, usageCount] = await Promise.all([
    listSupplyPriceHistory(supply.id),
    countSupplyUsage(supply.id),
  ])

  return (
    <SupplyFormTemplate
      action={updateSupplyAction}
      history={history}
      submitLabel="Guardar insumo"
      supply={supply}
      title="Editar insumo"
      usageCount={usageCount}
    />
  )
}
