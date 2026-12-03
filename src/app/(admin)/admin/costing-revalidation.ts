import { revalidatePath } from 'next/cache'

/** Revalidates the admin views whose costs depend on supplies or recipes. */
export function revalidateCostingViews(): void {
  revalidatePath('/admin/insumos')
  revalidatePath('/admin/preparaciones')
  revalidatePath('/admin/productos')
}

/**
 * Revalidates one product detail page and the shared costing views.
 *
 * @param productId - Product slug whose recipe changed.
 */
export function revalidateProductCosting(productId: string): void {
  revalidatePath(`/admin/productos/${productId}`)
  revalidateCostingViews()
}
