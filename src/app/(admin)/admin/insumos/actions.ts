'use server'

import { revalidateCostingViews } from '@/app/(admin)/admin/costing-revalidation'
import { supplyFormSchema } from '@/domain/costing/schemas'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { isUniqueViolation } from '@/infrastructure/db/repositories/postgres-error'
import {
  countSupplyUsage,
  createSupply,
  getSupplyById,
  updateSupply,
} from '@/infrastructure/db/supplies'
import { redirect } from 'next/navigation'
import { z } from 'zod'

export type CostingFormState = {
  error?: string
  success?: string
}

/**
 * Creates a supply and its initial purchase-price history row.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted supply form input.
 */
export async function createSupplyAction(
  _previousState: CostingFormState,
  formData: FormData
): Promise<CostingFormState> {
  await requireAdmin()
  const parsed = parseSupplyForm(formData)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  try {
    await createSupply(parsed.data)
  } catch (error) {
    if (isUniqueViolation(error, 'supplies_name_unique')) {
      return { error: 'Ya existe un insumo con ese nombre.' }
    }
    return { error: 'No pudimos guardar el insumo. Intenta de nuevo.' }
  }

  revalidateCostingViews()
  redirect('/admin/insumos')
}

/**
 * Updates a supply and records a new history row when its cost changes.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted supply form input.
 */
export async function updateSupplyAction(
  _previousState: CostingFormState,
  formData: FormData
): Promise<CostingFormState> {
  await requireAdmin()
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) return { error: 'El insumo no es válido.' }

  const parsed = parseSupplyForm(formData)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  try {
    const existing = await getSupplyById(id.data)
    if (!existing) return { error: 'No encontramos el insumo.' }

    if (existing.baseUnit !== parsed.data.baseUnit) {
      const usage = await countSupplyUsage(id.data)
      if (usage > 0) {
        return {
          error:
            'No puedes cambiar la unidad base de un insumo que ya está en uso.',
        }
      }
    }

    const updated = await updateSupply(id.data, parsed.data)
    if (!updated) return { error: 'No encontramos el insumo.' }
  } catch (error) {
    if (isUniqueViolation(error, 'supplies_name_unique')) {
      return { error: 'Ya existe un insumo con ese nombre.' }
    }
    return { error: 'No pudimos guardar el insumo. Intenta de nuevo.' }
  }

  revalidateCostingViews()
  redirect('/admin/insumos')
}

/**
 * Parses the shared supply create and edit form.
 *
 * @param formData - Untrusted supply form input.
 */
function parseSupplyForm(
  formData: FormData
): ReturnType<typeof supplyFormSchema.safeParse> {
  return supplyFormSchema.safeParse({
    active: formData.get('active'),
    baseUnit: formData.get('baseUnit'),
    kind: formData.get('kind'),
    name: formData.get('name'),
    notes: formData.get('notes') ?? '',
    purchasePrice: formData.get('purchasePrice'),
    purchaseQuantity: formData.get('purchaseQuantity'),
    purchaseUnit: formData.get('purchaseUnit'),
  })
}

/**
 * Returns the first validation message for a safe action error.
 *
 * @param error - Zod validation error.
 */
function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Revisa los datos del insumo.'
}
