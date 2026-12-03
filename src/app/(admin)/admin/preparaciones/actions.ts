'use server'

import { revalidateCostingViews } from '@/app/(admin)/admin/costing-revalidation'
import { preparationFormSchema } from '@/domain/costing/schemas'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  createPreparation,
  getPreparationById,
  updatePreparation,
} from '@/infrastructure/db/preparations'
import { isUniqueViolation } from '@/infrastructure/db/repositories/postgres-error'
import { redirect } from 'next/navigation'
import { z } from 'zod'

export type PreparationFormState = {
  error?: string
}

/**
 * Creates a preparation and its supply rows.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted preparation form input.
 */
export async function createPreparationAction(
  _previousState: PreparationFormState,
  formData: FormData
): Promise<PreparationFormState> {
  await requireAdmin()
  const parsed = parsePreparationForm(formData)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  try {
    await createPreparation(parsed.data, parsed.data.items)
  } catch (error) {
    if (isUniqueViolation(error, 'preparations_name_unique')) {
      return { error: 'Ya existe una preparación con ese nombre.' }
    }
    return { error: 'No pudimos guardar la preparación. Intenta de nuevo.' }
  }

  revalidateCostingViews()
  redirect('/admin/preparaciones')
}

/**
 * Replaces a preparation and its supply rows.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted preparation form input.
 */
export async function updatePreparationAction(
  _previousState: PreparationFormState,
  formData: FormData
): Promise<PreparationFormState> {
  await requireAdmin()
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) return { error: 'La preparación no es válida.' }

  const parsed = parsePreparationForm(formData)
  if (!parsed.success) return { error: firstIssue(parsed.error) }

  try {
    const existing = await getPreparationById(id.data)
    if (!existing) return { error: 'No encontramos la preparación.' }

    const updated = await updatePreparation(
      id.data,
      parsed.data,
      parsed.data.items
    )
    if (!updated) return { error: 'No encontramos la preparación.' }
  } catch (error) {
    if (isUniqueViolation(error, 'preparations_name_unique')) {
      return { error: 'Ya existe una preparación con ese nombre.' }
    }
    return { error: 'No pudimos guardar la preparación. Intenta de nuevo.' }
  }

  revalidateCostingViews()
  redirect('/admin/preparaciones')
}

/**
 * Parses the shared preparation create and edit form.
 *
 * @param formData - Untrusted preparation form input.
 */
function parsePreparationForm(
  formData: FormData
): ReturnType<typeof preparationFormSchema.safeParse> {
  const supplyIds = formData.getAll('supplyId')
  const quantities = formData.getAll('quantity')

  return preparationFormSchema.safeParse({
    active: formData.get('active'),
    items: supplyIds.map((supplyId, index) => ({
      quantity: quantities[index] ?? '',
      supplyId,
    })),
    name: formData.get('name'),
    notes: formData.get('notes') ?? '',
    wastePercent: formData.get('wastePercent'),
    yieldLabel: formData.get('yieldLabel'),
    yieldQuantity: formData.get('yieldQuantity'),
    yieldUnit: formData.get('yieldUnit'),
  })
}

/**
 * Returns the first validation message for a safe action error.
 *
 * @param error - Zod validation error.
 */
function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Revisa los datos de la preparación.'
}
